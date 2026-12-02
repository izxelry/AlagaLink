const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("resident"));

function validId(value) {
    return Number.isInteger(value) && value > 0 && value <= 2147483647;
}

router.get("/", async (req, res, next) => {
    try {
        const [appointments] = await db.execute(
            `SELECT a.id, a.schedule_id, a.status,
                    d.full_name AS dependent_name,
                    hs.service_name, hc.name AS health_center_name,
                    DATE_FORMAT(aps.appointment_date, '%Y-%m-%d') AS appointment_date,
                    TIME_FORMAT(aps.start_time, '%H:%i') AS start_time,
                    TIME_FORMAT(aps.end_time, '%H:%i') AS end_time
             FROM appointments a
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers hc ON hc.id = hs.health_center_id
             LEFT JOIN dependents d ON d.id = a.dependent_id
             WHERE a.resident_id = ?
             ORDER BY aps.appointment_date DESC, aps.start_time DESC, a.id DESC`,
            [req.user.id]
        );

        res.json(appointments);
    } catch (error) {
        next(error);
    }
});

router.post("/", async (req, res, next) => {
    const { schedule_id: scheduleId, dependent_id: dependentId = null } =
        req.body || {};

    if (!validId(scheduleId) || (dependentId !== null && !validId(dependentId))) {
        return res.status(400).json({ message: "Select a valid schedule and patient." });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [schedules] = await connection.execute(
            `SELECT aps.max_slots
             FROM appointment_schedules aps
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers hc ON hc.id = hs.health_center_id
             WHERE aps.id = ?
               AND aps.status = 'open'
               AND hs.status = 'active'
               AND hc.status = 'active'
               AND TIMESTAMP(aps.appointment_date, aps.start_time)
                   > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR)
             FOR UPDATE`,
            [scheduleId]
        );

        const schedule = schedules[0];

        if (!schedule) {
            await connection.rollback();
            return res.status(409).json({ message: "This schedule is no longer open." });
        }

        if (dependentId !== null) {
            const [dependents] = await connection.execute(
                `SELECT id FROM dependents
                 WHERE id = ? AND resident_id = ? AND status = 'approved'
                 FOR UPDATE`,
                [dependentId, req.user.id]
            );

            if (dependents.length === 0) {
                await connection.rollback();
                return res.status(403).json({
                    message: "Select an approved dependent from your account."
                });
            }
        }

        const [[usage]] = await connection.execute(
            `SELECT COUNT(*) AS booked,
                    COUNT(CASE WHEN resident_id = ? AND dependent_id <=> ?
                               THEN 1 END) AS duplicate_count
             FROM appointments
             WHERE schedule_id = ? AND status IN ('confirmed', 'completed')`,
            [req.user.id, dependentId, scheduleId]
        );

        if (usage.duplicate_count > 0 || usage.booked >= schedule.max_slots) {
            await connection.rollback();
            return res.status(409).json({
                message: usage.duplicate_count > 0
                    ? "This patient already has an appointment for this schedule."
                    : "This schedule is full. Choose another schedule."
            });
        }

        const [result] = await connection.execute(
            `INSERT INTO appointments (schedule_id, resident_id, dependent_id)
             VALUES (?, ?, ?)`,
            [scheduleId, req.user.id, dependentId]
        );

        await connection.commit();

        res.status(201).json({
            id: result.insertId,
            message: "Appointment confirmed."
        });
    } catch (error) {
        if (connection) {
            await connection.rollback().catch(() => {});
        }

        next(error);
    } finally {
        connection?.release();
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    console.error("Appointment request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the appointment request." });
});

module.exports = router;