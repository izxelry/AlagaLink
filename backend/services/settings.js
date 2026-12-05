const db = require("../config/db");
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

async function getSettings() {
    await ensureAppSettingsTable();
    const [[row]] = await db.execute("SELECT * FROM app_settings WHERE id = 1");
    return formatSettings(row);
}
module.exports = { DEFAULT_SETTINGS, ensureAppSettingsTable, formatSettings, getSettings };
