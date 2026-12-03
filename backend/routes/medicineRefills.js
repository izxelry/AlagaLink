const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("resident", "staff", "admin"));

router.get("/", async (req, res, next) => {
    const isResident = req.user.role === "resident";
    const ownerFilter = isResident ? "AND a.resident_id = ?" : "";

    try {
        const [rows] = await db.execute(
            `SELECT a.id, a.status AS appointment_status,
                    COALESCE(a.refill_status, 'pending') AS refill_status,
                    COALESCE(d.full_name, u.full_name) AS patient_name,
                    hs.service_name, hc.name AS health_center_name,
                    DATE_FORMAT(aps.appointment_date, '%Y-%m-%d') AS appointment_date
             FROM appointments a
             JOIN users u ON u.id = a.resident_id
             LEFT JOIN dependents d ON d.id = a.dependent_id
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers hc ON hc.id = hs.health_center_id
             WHERE hs.category = 'medicine_refill'
               AND (a.status <> 'cancelled' OR a.refill_status IS NOT NULL)
               ${ownerFilter}
             ORDER BY aps.appointment_date DESC, a.id DESC`,
            isResident ? [req.user.id] : []
        );

        res.json(rows);
    } catch (error) {
        next(error);
    }
});

router.patch("/:id", authorizeRoles("staff", "admin"), async (req, res, next) => {
    const id = Number(req.params.id);
    const status = req.body?.status;

    if (!Number.isInteger(id) || id < 1 || !["ready", "collected"].includes(status)) {
        return res.status(400).json({ message: "Invalid refill status." });
    }

    try {
        const [result] = await db.execute(
            `UPDATE appointments a
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             SET a.refill_status = ?
             WHERE a.id = ?
               AND hs.category = 'medicine_refill'
               AND a.status IN ('confirmed', 'completed')
               AND a.refill_status <=> ?`,
            [status, id, status === "ready" ? null : "ready"]
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({ message: "This refill cannot make that status change. Reload the page." });
        }

        res.json({ message: "Refill pickup status updated." });
    } catch (error) {
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Refill request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the refill request." });
});

module.exports = router;