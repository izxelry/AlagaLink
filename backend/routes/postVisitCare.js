const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("resident", "staff", "admin"));

function validId(value) {
    return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

router.get("/options", authorizeRoles("staff", "admin"), async (req, res, next) => {
    try {
        const [[visits], [centers]] = await Promise.all([
            db.execute(
                `SELECT a.id, hc.id AS health_center_id, hc.name AS health_center_name,
                        COALESCE(d.full_name, u.full_name) AS patient_name,
                        hs.service_name,
                        DATE_FORMAT(aps.appointment_date, '%Y-%m-%d') AS appointment_date
                 FROM appointments a
                 JOIN users u ON u.id = a.resident_id
                 LEFT JOIN dependents d ON d.id = a.dependent_id
                 JOIN appointment_schedules aps ON aps.id = a.schedule_id
                 JOIN health_services hs ON hs.id = aps.health_service_id
                 JOIN health_centers hc ON hc.id = hs.health_center_id
                 WHERE a.status = 'completed'
                 ORDER BY aps.appointment_date DESC, a.id DESC`
            ),
            db.execute("SELECT id, name FROM health_centers WHERE status = 'active' ORDER BY name")
        ]);

        res.json({ visits, centers });
    } catch (error) {
        next(error);
    }
});

router.get("/", async (req, res, next) => {
    const isResident = req.user.role === "resident";

    try {
        const [rows] = await db.execute(
            `SELECT c.id, c.kind, c.instructions,
                    DATE_FORMAT(c.follow_up_date, '%Y-%m-%d') AS follow_up_date,
                    destination.name AS referral_center_name,
                    COALESCE(d.full_name, u.full_name) AS patient_name,
                    hs.service_name, source.name AS health_center_name,
                    DATE_FORMAT(aps.appointment_date, '%Y-%m-%d') AS appointment_date
             FROM post_visit_care c
             JOIN appointments a ON a.id = c.appointment_id
             JOIN users u ON u.id = a.resident_id
             LEFT JOIN dependents d ON d.id = a.dependent_id
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers source ON source.id = hs.health_center_id
             LEFT JOIN health_centers destination ON destination.id = c.referral_center_id
             ${isResident ? "WHERE a.resident_id = ?" : ""}
             ORDER BY c.id DESC`,
            isResident ? [req.user.id] : []
        );

        res.json(rows);
    } catch (error) {
        next(error);
    }
});

router.post("/", authorizeRoles("staff", "admin"), async (req, res, next) => {
    const {
        appointment_id: appointmentId,
        kind,
        follow_up_date: followUpDate,
        referral_center_id: referralCenterId,
        instructions
    } = req.body || {};

    const note = typeof instructions === "string" ? instructions.trim() : "";

    if (
        !validId(appointmentId) ||
        !["follow_up", "referral"].includes(kind) ||
        !note || note.length > 500 ||
        (kind === "follow_up" && !validDate(followUpDate)) ||
        (kind === "referral" && !validId(referralCenterId))
    ) {
        return res.status(400).json({ message: "Complete the visit, next step, and instructions." });
    }

    const date = kind === "follow_up" ? followUpDate : null;
    const centerId = kind === "referral" ? referralCenterId : null;

    try {
        const [result] = await db.execute(
            `INSERT INTO post_visit_care
                (appointment_id, recorded_by, kind, follow_up_date, referral_center_id, instructions)
             SELECT a.id, ?, ?, ?, ?, ?
             FROM appointments a
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             LEFT JOIN health_centers target
                ON target.id = ? AND target.status = 'active'
             WHERE a.id = ?
               AND a.status = 'completed'
               AND (
                   ? >= DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))
                   OR target.id <> hs.health_center_id
               )`,
            [req.user.id, kind, date, centerId, note, centerId, appointmentId, date]
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({
                message: "Select a completed visit and either a date from today onward or a different active center."
            });
        }

        res.status(201).json({ message: "Post-visit record saved." });
    } catch (error) {
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Post-visit request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the post-visit request." });
});

module.exports = router;