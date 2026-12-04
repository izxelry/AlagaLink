const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

router.get("/staff-appointments", authorizeRoles("staff", "admin"), async (req, res, next) => {
    try {
        const [rows] = await db.execute(
            `SELECT a.id, a.status, a.queue_status,
                    COALESCE(d.full_name, u.full_name) AS patient_name,
                    hs.service_name, hc.name AS health_center_name,
                    DATE_FORMAT(aps.appointment_date, '%Y-%m-%d') AS appointment_date,
                    TIME_FORMAT(aps.start_time, '%H:%i') AS start_time,
                    TIME_FORMAT(aps.end_time, '%H:%i') AS end_time
             FROM appointments a
             JOIN users u ON u.id = a.resident_id
             LEFT JOIN dependents d ON d.id = a.dependent_id
             JOIN appointment_schedules aps ON aps.id = a.schedule_id
             JOIN health_services hs ON hs.id = aps.health_service_id
             JOIN health_centers hc ON hc.id = hs.health_center_id
             ORDER BY aps.appointment_date DESC, aps.start_time DESC, a.id DESC`
        );

        res.json(rows);
    } catch (error) {
        next(error);
    }
});

router.get("/users", authorizeRoles("admin"), async (req, res, next) => {
    try {
        const [users] = await db.execute(
            "SELECT id, full_name, email, role FROM users ORDER BY full_name, id"
        );
        res.json(users);
    } catch (error) {
        next(error);
    }
});

router.patch("/users/:id/role", authorizeRoles("admin"), async (req, res, next) => {
    const id = Number(req.params.id);
    const role = req.body?.role;
    const roles = ["resident", "staff", "transport_coordinator", "admin"];

    if (!Number.isInteger(id) || id < 1 || id > 2147483647 || !roles.includes(role)) {
        return res.status(400).json({ message: "Select a valid account and role." });
    }

    if (id === req.user.id && role !== "admin") {
        return res.status(409).json({
            message: "You cannot remove your own administrator role."
        });
    }

    try {
        const [result] = await db.execute(
            "UPDATE users SET role = ? WHERE id = ?",
            [role, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "The account was not found."
            });
        }

        res.json({ message: "User role updated." });
    } catch (error) {
        next(error);
    }
});

router.get("/settings", authorizeRoles("resident", "admin"), async (req, res, next) => {
    try {
        const [[settings]] = await db.execute(
            "SELECT booking_notice FROM app_settings WHERE id = 1"
        );
        res.json(settings || { booking_notice: "" });
    } catch (error) {
        next(error);
    }
});

router.patch("/settings", authorizeRoles("admin"), async (req, res, next) => {
    const notice = req.body?.booking_notice;

    if (typeof notice !== "string" || notice.trim().length > 500) {
        return res.status(400).json({ message: "Use up to 500 characters for the booking notice." });
    }

    try {
        await db.execute(
            `INSERT INTO app_settings (id, booking_notice)
             VALUES (1, ?)
             ON DUPLICATE KEY UPDATE booking_notice = ?`,
            [notice.trim(), notice.trim()]
        );

        res.json({ message: "Booking notice saved.", booking_notice: notice.trim() });
    } catch (error) {
        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Portal request failed:", error.code || error.name);
    res.status(500).json({ message: "Could not complete the portal request." });
});

module.exports = router;