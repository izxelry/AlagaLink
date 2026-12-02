const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();
const todayInManila = "DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))";

router.use(authenticateToken, authorizeRoles("resident", "staff", "admin"));

router.get("/", async (req, res, next) => {
    const isResident = req.user.role === "resident";
    const ownerFilter = isResident ? "AND a.resident_id = ?" : "";
    const params = isResident ? [req.user.id] : [];

    try {
        const [rows] = await db.execute(
            `SELECT a.id, a.queue_status,
                    COALESCE(d.full_name, u.full_name) AS patient_name,
                    hs.service_name, hc.name AS health_center_name,
                    TIME_FORMAT(aps.start_time, '%H:%i') AS start_time
             FROM appointments a
             JOIN users u ON u.id = a.resident_id
             LEFT JOIN dependents d ON d.id = a.dependent_id
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers hc ON hc.id = hs.health_center_id
             WHERE aps.appointment_date = ${todayInManila}
               AND a.status IN ('confirmed', 'completed')
               ${ownerFilter}
             ORDER BY a.checked_in_at IS NULL, a.checked_in_at, aps.start_time, a.id`,
            params
        );

        res.json(rows);
    } catch (error) {
        next(error);
    }
});

router.patch("/:id", authorizeRoles("staff", "admin"), async (req, res, next) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    const previous = { waiting: null, called: "waiting", served: "called" };

    if (
        !Number.isInteger(id) || id < 1 ||
        typeof status !== "string" ||
        !Object.hasOwn(previous, status)
    ) {
        return res.status(400).json({ message: "Invalid queue update." });
    }

    try {
        const [result] = await db.execute(
            `UPDATE appointments a
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             SET a.queue_status = ?,
                 a.checked_in_at = COALESCE(a.checked_in_at, UTC_TIMESTAMP()),
                 a.status = IF(? = 'served', 'completed', 'confirmed')
             WHERE a.id = ?
               AND a.status = 'confirmed'
               AND a.queue_status <=> ?
               AND aps.appointment_date = ${todayInManila}`,
            [status, status, id, previous[status]]
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({ message: "The visit or queue status changed. Reload the queue." });
        }

        res.json({ message: "Queue status updated." });
    } catch (error) {
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Queue request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the queue request." });
});

module.exports = router;