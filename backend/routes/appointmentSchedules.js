const express = require("express");
const db = require("../config/db");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

// Materialize one requested month so bookings keep using real schedule IDs.
async function ensureMonth(month) {
    const [year, number] = month.split("-").map(Number);
    const days = new Date(Date.UTC(year, number, 0)).getUTCDate();
    const dates = Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
    const hours = [8, 9, 10, 11, 13, 14, 15, 16];
    const dateSql = dates.map(() => "SELECT ? AS day").join(" UNION ALL ");
    const timeSql = hours.map(() => "SELECT ? AS start_time, ? AS end_time").join(" UNION ALL ");
    await db.execute(`INSERT INTO appointment_schedules
        (health_service_id, appointment_date, start_time, end_time, max_slots, status)
        SELECT hs.id, dates.day, times.start_time, times.end_time, 10, 'open'
        FROM health_services hs
        JOIN health_centers hc ON hc.id = hs.health_center_id
        CROSS JOIN (${dateSql}) dates CROSS JOIN (${timeSql}) times
        WHERE hs.status = 'active' AND hc.status = 'active'
        AND dates.day >= DATE(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))
        AND NOT EXISTS (SELECT 1 FROM appointment_schedules existing
            WHERE existing.health_service_id = hs.id AND existing.appointment_date = dates.day)
        ON DUPLICATE KEY UPDATE id = appointment_schedules.id`,
        [...dates, ...hours.flatMap((hour) => [`${String(hour).padStart(2, "0")}:00`, `${String(hour + 1).padStart(2, "0")}:00`])]);
}

function validateSchedule(body) {
    const {
        health_service_id,
        appointment_date,
        start_time,
        end_time,
        max_slots,
        status = "open"
    } = body || {};

    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

    return (
        Number.isSafeInteger(Number(health_service_id)) &&
        Number(health_service_id) > 0 &&
        typeof appointment_date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(appointment_date) &&
        typeof start_time === "string" &&
        typeof end_time === "string" &&
        validTime.test(start_time) &&
        validTime.test(end_time) &&
        end_time > start_time &&
        Number.isSafeInteger(Number(max_slots)) &&
        Number(max_slots) > 0 &&
        Number(max_slots) <= 1000 &&
        ["open", "closed"].includes(status)
    );
}

function handleDatabaseError(error, res) {
    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
            message: "This appointment schedule already exists."
        });
    }

    if (error.code === "ER_NO_REFERENCED_ROW_2") {
        return res.status(400).json({
            message: "Selected health service does not exist."
        });
    }

    if (error.code === "ER_ROW_IS_REFERENCED_2") {
        return res.status(409).json({
            message: "This schedule has associated appointments. Close the schedule instead."
        });
    }

    if (
        error.code === "ER_TRUNCATED_WRONG_VALUE" ||
        error.code === "ER_WRONG_VALUE"
    ) {
        return res.status(400).json({
            message: "Please enter a valid appointment date."
        });
    }

    console.error(error.message);

    return res.status(500).json({
        message: "A database operation failed."
    });
}

// View appointment schedules
router.get(
    "/",
    authorizeRoles("admin", "staff", "resident"),
    async (req, res) => {
        try {
            const month = req.query.month || new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).format(new Date());
            if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) {
                return res.status(400).json({ message: "Choose a valid month between 2000 and 2099." });
            }
            await ensureMonth(month);
            let sql = `
                SELECT
                    aps.id,
                    aps.health_service_id,
                    DATE_FORMAT(
                        aps.appointment_date,
                        '%Y-%m-%d'
                    ) AS appointment_date,
                    TIME_FORMAT(
                        aps.start_time,
                        '%H:%i'
                    ) AS start_time,
                    TIME_FORMAT(
                        aps.end_time,
                        '%H:%i'
                    ) AS end_time,
                    aps.max_slots,
                    GREATEST(0, aps.max_slots - COALESCE(booked.booked_count, 0)) AS remaining_slots,
                    aps.status,
                    hs.service_name,
                    hs.category,
                    hc.name AS health_center_name,
                    hc.id AS health_center_id,
                    hc.barangay
                FROM appointment_schedules aps
                INNER JOIN health_services hs
                    ON aps.health_service_id = hs.id
                INNER JOIN health_centers hc
                    ON hs.health_center_id = hc.id
                LEFT JOIN (
                    SELECT schedule_id, COUNT(*) AS booked_count
                    FROM appointments
                    WHERE status IN ('confirmed', 'completed')
                    GROUP BY schedule_id
                ) booked
                    ON booked.schedule_id = aps.id
            `;

            if (req.user.role === "resident") {
                sql += `
                    WHERE aps.status = 'open'
                    AND hs.status = 'active'
                    AND hc.status = 'active'
                    AND TIMESTAMP(
                        aps.appointment_date,
                        aps.start_time
                    ) > DATE_ADD(
                        UTC_TIMESTAMP(),
                        INTERVAL 8 HOUR
                    )
                `;
            }

            sql += req.user.role === "resident" ? " AND " : " WHERE ";
            sql += "aps.appointment_date >= ? AND aps.appointment_date < DATE_ADD(?, INTERVAL 1 MONTH)";
            sql += `
                ORDER BY
                    aps.appointment_date ASC,
                    aps.start_time ASC
            `;

            const [schedules] = await db.execute(sql, [`${month}-01`, `${month}-01`]);

            res.set("Cache-Control", "private, no-store").json(schedules);

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

// Add appointment schedule
router.post(
    "/",
    authorizeRoles("admin", "staff"),
    async (req, res) => {
        try {
            if (!validateSchedule(req.body)) {
                return res.status(400).json({
                    message: "Please provide a valid appointment schedule."
                });
            }

            const {
                health_service_id,
                appointment_date,
                start_time,
                end_time,
                max_slots,
                status = "open"
            } = req.body;

            const [result] = await db.execute(
                `INSERT INTO appointment_schedules
                (
                    health_service_id,
                    appointment_date,
                    start_time,
                    end_time,
                    max_slots,
                    status
                )
                VALUES (?, ?, ?, ?, ?, ?)`,
                [
                    Number(health_service_id),
                    appointment_date,
                    start_time,
                    end_time,
                    Number(max_slots),
                    status
                ]
            );

            res.status(201).json({
                message: "Appointment schedule created successfully.",
                id: result.insertId
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

// Closing a day keeps existing bookings and prevents defaults from reopening it.
router.post("/day-status", authorizeRoles("admin", "staff"), async (req, res) => {
    const { appointment_date, health_center_id, status } = req.body || {};
    if (!/^20\d{2}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(appointment_date || "") ||
        !Number.isSafeInteger(Number(health_center_id)) || Number(health_center_id) <= 0 ||
        !["open", "closed"].includes(status)) {
        return res.status(400).json({ message: "Choose a facility, date, and valid status." });
    }
    try {
        await ensureMonth(appointment_date.slice(0, 7));
        await db.execute(`UPDATE appointment_schedules aps
            JOIN health_services hs ON hs.id = aps.health_service_id
            SET aps.status = ? WHERE hs.health_center_id = ? AND aps.appointment_date = ?`,
            [status, Number(health_center_id), appointment_date]);
        res.json({ message: `Day ${status}. Existing bookings are retained.` });
    } catch (error) { handleDatabaseError(error, res); }
});

// Update appointment schedule
router.put(
    "/:id",
    authorizeRoles("admin", "staff"),
    async (req, res) => {
        try {
            if (!validateSchedule(req.body)) {
                return res.status(400).json({
                    message: "Please provide a valid appointment schedule."
                });
            }

            const {
                health_service_id,
                appointment_date,
                start_time,
                end_time,
                max_slots,
                status = "open"
            } = req.body;

            const [result] = await db.execute(
                `UPDATE appointment_schedules
                SET health_service_id = ?,
                    appointment_date = ?,
                    start_time = ?,
                    end_time = ?,
                    max_slots = ?,
                    status = ?
                WHERE id = ?`,
                [
                    Number(health_service_id),
                    appointment_date,
                    start_time,
                    end_time,
                    Number(max_slots),
                    status,
                    req.params.id
                ]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Appointment schedule not found."
                });
            }

            res.json({
                message: "Appointment schedule updated successfully."
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

// Delete appointment schedule
router.delete(
    "/:id",
    authorizeRoles("admin", "staff"),
    async (req, res) => {
        try {
            const [result] = await db.execute(
                "UPDATE appointment_schedules SET status = 'closed' WHERE id = ?",
                [req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Appointment schedule not found."
                });
            }

            res.json({
                message: "Appointment schedule closed successfully."
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

module.exports = router;
