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

const DEFAULT_SETTINGS = {
    site_name: "AlagaLink",
    support_email: "support@alagalink.ph",
    support_phone: "(02) 8870-1600",
    booking_notice: "",
    allow_registration: true,
    allow_transport_requests: true,
    require_dependent_approval: true,
    maintenance_mode: false,
    max_active_bookings_per_resident: 3,
    default_theme: "light"
};

let appSettingsReadyPromise = null;

function ensureAppSettingsTable() {
    if (!appSettingsReadyPromise) {
        appSettingsReadyPromise = db.execute(`
            CREATE TABLE IF NOT EXISTS app_settings (
                id INT PRIMARY KEY DEFAULT 1,
                site_name VARCHAR(120) NOT NULL DEFAULT 'AlagaLink',
                support_email VARCHAR(255) NOT NULL DEFAULT 'support@alagalink.ph',
                support_phone VARCHAR(30) NOT NULL DEFAULT '(02) 8870-1600',
                booking_notice VARCHAR(500) NOT NULL DEFAULT '',
                allow_registration TINYINT(1) NOT NULL DEFAULT 1,
                allow_transport_requests TINYINT(1) NOT NULL DEFAULT 1,
                require_dependent_approval TINYINT(1) NOT NULL DEFAULT 1,
                maintenance_mode TINYINT(1) NOT NULL DEFAULT 0,
                max_active_bookings_per_resident INT NOT NULL DEFAULT 3,
                default_theme ENUM('light', 'dark') NOT NULL DEFAULT 'light',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB
        `)
            .then(() => db.execute("INSERT IGNORE INTO app_settings (id) VALUES (1)"))
            .catch((err) => {
                appSettingsReadyPromise = null;
                throw err;
            });
    }
    return appSettingsReadyPromise;
}

function formatSettings(row) {
    if (!row) return { ...DEFAULT_SETTINGS };
    return {
        site_name: row.site_name || DEFAULT_SETTINGS.site_name,
        support_email: row.support_email ?? DEFAULT_SETTINGS.support_email,
        support_phone: row.support_phone ?? DEFAULT_SETTINGS.support_phone,
        booking_notice: row.booking_notice ?? "",
        allow_registration: Boolean(row.allow_registration),
        allow_transport_requests: Boolean(row.allow_transport_requests),
        require_dependent_approval: Boolean(row.require_dependent_approval),
        maintenance_mode: Boolean(row.maintenance_mode),
        max_active_bookings_per_resident: Number(row.max_active_bookings_per_resident) || 3,
        default_theme: row.default_theme === "dark" ? "dark" : "light",
        updated_at: row.updated_at || null
    };
}

router.get("/settings", authorizeRoles("resident", "staff", "transport_coordinator", "admin"), async (req, res, next) => {
    try {
        await ensureAppSettingsTable();
        const [[settings]] = await db.execute(
            `SELECT site_name, support_email, support_phone, booking_notice,
                    allow_registration, allow_transport_requests,
                    require_dependent_approval, maintenance_mode,
                    max_active_bookings_per_resident, default_theme, updated_at
             FROM app_settings WHERE id = 1`
        );
        res.json(formatSettings(settings));
    } catch (error) {
        next(error);
    }
});

router.patch("/settings", authorizeRoles("admin"), async (req, res, next) => {
    const body = req.body || {};
    const siteName = typeof body.site_name === "string" ? body.site_name.trim() : DEFAULT_SETTINGS.site_name;
    const supportEmail = typeof body.support_email === "string" ? body.support_email.trim() : DEFAULT_SETTINGS.support_email;
    const supportPhone = typeof body.support_phone === "string" ? body.support_phone.trim() : DEFAULT_SETTINGS.support_phone;
    const notice = typeof body.booking_notice === "string" ? body.booking_notice.trim() : "";
    const maxBookings = Number(body.max_active_bookings_per_resident ?? DEFAULT_SETTINGS.max_active_bookings_per_resident);
    const defaultTheme = body.default_theme === "dark" ? "dark" : "light";

    if (!siteName || siteName.length > 120) {
        return res.status(400).json({ message: "Portal name must be between 1 and 120 characters." });
    }
    if (supportEmail && (supportEmail.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail))) {
        return res.status(400).json({ message: "Enter a valid support email address." });
    }
    if (supportPhone.length > 30) {
        return res.status(400).json({ message: "Support phone number must be 30 characters or fewer." });
    }
    if (notice.length > 500) {
        return res.status(400).json({ message: "Use up to 500 characters for the booking notice." });
    }
    if (!Number.isInteger(maxBookings) || maxBookings < 1 || maxBookings > 20) {
        return res.status(400).json({ message: "Max active bookings per resident must be between 1 and 20." });
    }

    const allowRegistration = body.allow_registration !== undefined ? Boolean(body.allow_registration) : DEFAULT_SETTINGS.allow_registration;
    const allowTransport = body.allow_transport_requests !== undefined ? Boolean(body.allow_transport_requests) : DEFAULT_SETTINGS.allow_transport_requests;
    const requireDependentApproval = body.require_dependent_approval !== undefined ? Boolean(body.require_dependent_approval) : DEFAULT_SETTINGS.require_dependent_approval;
    const maintenanceMode = body.maintenance_mode !== undefined ? Boolean(body.maintenance_mode) : DEFAULT_SETTINGS.maintenance_mode;

    try {
        await ensureAppSettingsTable();
        await db.execute(
            `UPDATE app_settings
             SET site_name = ?,
                 support_email = ?,
                 support_phone = ?,
                 booking_notice = ?,
                 allow_registration = ?,
                 allow_transport_requests = ?,
                 require_dependent_approval = ?,
                 maintenance_mode = ?,
                 max_active_bookings_per_resident = ?,
                 default_theme = ?
             WHERE id = 1`,
            [
                siteName,
                supportEmail,
                supportPhone,
                notice,
                allowRegistration ? 1 : 0,
                allowTransport ? 1 : 0,
                requireDependentApproval ? 1 : 0,
                maintenanceMode ? 1 : 0,
                maxBookings,
                defaultTheme
            ]
        );

        const [[updated]] = await db.execute(
            `SELECT site_name, support_email, support_phone, booking_notice,
                    allow_registration, allow_transport_requests,
                    require_dependent_approval, maintenance_mode,
                    max_active_bookings_per_resident, default_theme, updated_at
             FROM app_settings WHERE id = 1`
        );

        res.json({
            message: "System settings saved.",
            ...formatSettings(updated)
        });
    } catch (error) {
        next(error);
    }
});

router.post("/settings/reset", authorizeRoles("admin"), async (req, res, next) => {
    try {
        await ensureAppSettingsTable();
        await db.execute(
            `UPDATE app_settings
             SET site_name = ?,
                 support_email = ?,
                 support_phone = ?,
                 booking_notice = ?,
                 allow_registration = ?,
                 allow_transport_requests = ?,
                 require_dependent_approval = ?,
                 maintenance_mode = ?,
                 max_active_bookings_per_resident = ?,
                 default_theme = ?
             WHERE id = 1`,
            [
                DEFAULT_SETTINGS.site_name,
                DEFAULT_SETTINGS.support_email,
                DEFAULT_SETTINGS.support_phone,
                DEFAULT_SETTINGS.booking_notice,
                1,
                1,
                1,
                0,
                DEFAULT_SETTINGS.max_active_bookings_per_resident,
                DEFAULT_SETTINGS.default_theme
            ]
        );

        const [[updated]] = await db.execute(
            `SELECT site_name, support_email, support_phone, booking_notice,
                    allow_registration, allow_transport_requests,
                    require_dependent_approval, maintenance_mode,
                    max_active_bookings_per_resident, default_theme, updated_at
             FROM app_settings WHERE id = 1`
        );

        res.json({
            message: "System settings reset to defaults.",
            ...formatSettings(updated)
        });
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