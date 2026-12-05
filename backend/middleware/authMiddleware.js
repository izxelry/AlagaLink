const { getSettings } = require("../services/settings");
const jwt = require("jsonwebtoken");
const db = require("../config/db");

async function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(" ")[1];

    if (!authHeader?.startsWith("Bearer ") || !token) {
        return res.status(401).json({
            message: "Access denied. Please log in."
        });
    }

    let decoded;

    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"]
        });
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token."
        });
    }

    try {
        const [users] = await db.execute(
            `SELECT id, full_name, email, role
             FROM users WHERE id = ?`,
            [decoded.id]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "User account not found."
            });
        }

        req.user = users[0];
        if (req.user.role === "transport_coordinator") {
            return res.status(403).json({ message: "This account has been retired." });
        }

        if (req.user.role === "resident") {
            const settings = await getSettings();
            req.settings = settings;
            const path = req.originalUrl.split("?")[0];
            if (settings.maintenance_mode && path !== "/api/portal-tools/settings" && !path.startsWith("/api/dashboard/")) {
                return res.status(503).json({ code: "MAINTENANCE", message: "Server is down or under construction" });
            }
        }
        next();
    } catch (error) {
        console.error("Authentication error:", error.message);

        res.status(500).json({
            message: "Authentication failed."
        });
    }
}

function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "You do not have permission to access this resource."
            });
        }

        next();
    };
}

module.exports = {
    authenticateToken,
    authorizeRoles
};