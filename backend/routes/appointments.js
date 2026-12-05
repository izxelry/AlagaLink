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

async function lockSchedule(connection, scheduleId) {
    const [[schedule]] = await connection.execute(
        `SELECT aps.id, aps.health_service_id, aps.max_slots,
                aps.status, hs.status AS service_status,
                hc.status AS center_status,
                TIMESTAMP(aps.appointment_date, aps.start_time)
                    > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR) AS is_upcoming
         FROM appointment_schedules aps
         JOIN health_services hs ON hs.id = aps.health_service_id
         JOIN health_centers hc ON hc.id = hs.health_center_id
         WHERE aps.id = ?
         FOR UPDATE`,
        [scheduleId]
    );

    return schedule;
}

function isBookable(schedule) {
    return Boolean(
        schedule?.is_upcoming &&
        schedule.status === "open" &&
        schedule.service_status === "active" &&
        schedule.center_status === "active"
    );
}

async function hasApprovedDependent(connection, dependentId, residentId) {
    if (dependentId === null) return true;

    const [[dependent]] = await connection.execute(
        `SELECT id FROM dependents
         WHERE id = ? AND resident_id = ? AND status = 'approved'
         FOR UPDATE`,
        [dependentId, residentId]
    );

    return Boolean(dependent);
}

async function getScheduleUsage(connection, scheduleId, residentId, dependentId) {
    const [[usage]] = await connection.execute(
        `SELECT COUNT(*) AS booked,
                COUNT(CASE WHEN resident_id = ? AND dependent_id <=> ?
                           THEN 1 END) AS duplicate_count
         FROM appointments
         WHERE schedule_id = ? AND status IN ('confirmed', 'completed')`,
        [residentId, dependentId, scheduleId]
    );

    return usage;
}

router.get("/", async (req, res, next) => {
    try {
        const [appointments] = await db.execute(
            `SELECT a.id, a.schedule_id, a.status, a.queue_status,
                    a.checked_in_at, aps.health_service_id,
                    (
                        a.status = 'confirmed'
                        AND a.queue_status IS NULL
                        AND TIMESTAMP(aps.appointment_date, aps.start_time)
                            > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR)
                    ) AS can_modify,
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

        res.set("Cache-Control", "private, no-store").json(appointments);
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
        const settings = req.settings;
        connection = await db.getConnection();
        // Read current counts after acquiring the user and schedule locks.
        await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
        await connection.beginTransaction();

        await connection.execute("SELECT id FROM users WHERE id = ? FOR UPDATE", [req.user.id]);
        const schedule = await lockSchedule(connection, scheduleId);

        if (!isBookable(schedule)) {
            await connection.rollback();
            return res.status(409).json({ message: "This schedule is no longer open." });
        }

        const [[usageTotal]] = await connection.execute(`SELECT COUNT(*) AS total FROM appointments a
            JOIN appointment_schedules aps ON aps.id = a.schedule_id
            WHERE a.resident_id = ? AND a.status = 'confirmed'
            AND TIMESTAMP(aps.appointment_date, aps.end_time) > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR)`, [req.user.id]);
        if (usageTotal.total >= settings.max_active_bookings_per_resident) {
            await connection.rollback();
            return res.status(409).json({ message: `You may have up to ${settings.max_active_bookings_per_resident} active bookings.` });
        }
        if (!(await hasApprovedDependent(connection, dependentId, req.user.id))) {
            await connection.rollback();
            return res.status(403).json({
                message: "Select an approved dependent from your account."
            });
        }

        const usage = await getScheduleUsage(connection, scheduleId, req.user.id, dependentId);

        if (usage.duplicate_count > 0 || usage.booked >= schedule.max_slots) {
            await connection.rollback();
            return res.status(409).json({
                message: usage.duplicate_count > 0
                    ? "This patient already has an appointment for this schedule."
                    : "This schedule is full. Choose another schedule."
            });
        }

        const [result] = await connection.execute(
            `INSERT INTO appointments (schedule_id, resident_id, dependent_id, status)
             VALUES (?, ?, ?, 'confirmed')`,
            [scheduleId, req.user.id, dependentId]
        );

        await connection.commit();

        res.status(201).json({
            id: result.insertId,
            remaining_slots: schedule.max_slots - usage.booked - 1,
            message: "Appointment confirmed."
        });
    } catch (error) {
        if (connection) await connection.rollback().catch(() => {});
        next(error);
    } finally {
        connection?.release();
    }
});

router.patch("/:id", async (req, res, next) => {
    const appointmentId = Number(req.params.id);

    if (!validId(appointmentId) || req.body?.action !== "cancel") {
        return res.status(400).json({ message: "Choose a valid appointment to cancel." });
    }

    try {
        const [result] = await db.execute(
            `UPDATE appointments a
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             SET a.status = 'cancelled'
             WHERE a.id = ?
               AND a.resident_id = ?
               AND a.status = 'confirmed'
               AND a.queue_status IS NULL
               AND TIMESTAMP(aps.appointment_date, aps.start_time)
                   > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR)`,
            [appointmentId, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(409).json({
                message: "This appointment is unavailable for cancellation. Refresh your appointments."
            });
        }

        res.json({ message: "Appointment cancelled." });
    } catch (error) {
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    if (["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(error.code)) {
        return res.status(409).json({
            message: "Another appointment change was in progress. Please try again."
        });
    }

    console.error("Appointment request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the appointment request." });
});

module.exports = router;
