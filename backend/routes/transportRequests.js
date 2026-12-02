const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken, authorizeRoles("resident"));

router.get("/", async (req, res, next) => {
    try {
        const [requests] = await db.execute(
            `SELECT tr.id, tr.appointment_id, tr.pickup_address,
                    tr.contact_number,
                    CASE
                        WHEN a.status = 'cancelled' THEN 'cancelled'
                        ELSE tr.status
                    END AS status,
                    hs.service_name, hc.name AS health_center_name,
                    DATE_FORMAT(aps.appointment_date, '%Y-%m-%d') AS appointment_date,
                    TIME_FORMAT(aps.start_time, '%H:%i') AS start_time
             FROM transport_requests tr
             JOIN appointments a ON a.id = tr.appointment_id
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers hc ON hc.id = hs.health_center_id
             WHERE a.resident_id = ?
             ORDER BY tr.id DESC`,
            [req.user.id]
        );

        res.json(requests);
    } catch (error) {
        next(error);
    }
});

router.post("/", async (req, res, next) => {
    const { appointment_id: appointmentId, pickup_address, contact_number } =
        req.body || {};

    const address = typeof pickup_address === "string" ? pickup_address.trim() : "";
    const phone = typeof contact_number === "string" ? contact_number.trim() : "";

    if (
        !Number.isInteger(appointmentId) ||
        appointmentId < 1 ||
        appointmentId > 2147483647 ||
        !address ||
        address.length > 255 ||
        !/^\+?[\d ()-]{7,30}$/.test(phone) ||
        phone.length > 30 ||
        phone.replace(/\D/g, "").length < 7
    ) {
        return res.status(400).json({
            message: "Select an appointment and enter a pickup address and contact number."
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [[appointment]] = await connection.execute(
            `SELECT schedule_id, status
             FROM appointments
             WHERE id = ? AND resident_id = ?
             FOR UPDATE`,
            [appointmentId, req.user.id]
        );

        if (!appointment) {
            await connection.rollback();
            return res.status(404).json({ message: "Appointment not found." });
        }

        const [[schedule]] = await connection.execute(
            `SELECT TIMESTAMP(appointment_date, start_time)
                        > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR) AS is_upcoming
             FROM appointment_schedules
             WHERE id = ?
             FOR UPDATE`,
            [appointment.schedule_id]
        );

        if (appointment.status !== "confirmed" || !schedule?.is_upcoming) {
            await connection.rollback();
            return res.status(409).json({
                message: "Transport is available for upcoming confirmed appointments."
            });
        }

        const [result] = await connection.execute(
            `INSERT INTO transport_requests
                (appointment_id, pickup_address, contact_number)
             VALUES (?, ?, ?)`,
            [appointmentId, address, phone]
        );

        await connection.commit();

        res.status(201).json({
            id: result.insertId,
            message: "Transport request submitted for review."
        });
    } catch (error) {
        if (connection) await connection.rollback().catch(() => {});

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "This appointment already has a transport request."
            });
        }

        if (["ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT"].includes(error.code)) {
            return res.status(409).json({
                message: "The appointment is being updated. Please try again."
            });
        }

        next(error);
    } finally {
        connection?.release();
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    console.error("Transport request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the transport request." });
});

module.exports = router;