const express = require("express");
const db = require("../config/db");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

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

            sql += `
                ORDER BY
                    aps.appointment_date ASC,
                    aps.start_time ASC
            `;

            const [schedules] = await db.execute(sql);

            res.json(schedules);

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
                "DELETE FROM appointment_schedules WHERE id = ?",
                [req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Appointment schedule not found."
                });
            }

            res.json({
                message: "Appointment schedule deleted successfully."
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

module.exports = router;