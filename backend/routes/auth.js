const { getSettings } = require("../services/settings");
const crypto = require("node:crypto");
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
const db = require("../config/db");

const router = express.Router();

let passwordResetsReadyPromise = null;

function ensurePasswordResetsTable() {
    if (!passwordResetsReadyPromise) {
        passwordResetsReadyPromise = db.execute(`
            CREATE TABLE IF NOT EXISTS password_resets (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                token_hash VARCHAR(64) NOT NULL,
                expires_at DATETIME NOT NULL,
                used_at DATETIME NULL,
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                KEY idx_password_resets_user_token (user_id, token_hash),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            ) ENGINE=InnoDB
        `).catch((err) => {
            passwordResetsReadyPromise = null;
            throw err;
        });
    }
    return passwordResetsReadyPromise;
}

function hashResetCode(code) {
    return crypto.createHash("sha256").update(code).digest("hex");
}

function getFirebaseApiKey() {
    return process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "";
}

async function ensureFirebaseUser(email, password) {
    const apiKey = getFirebaseApiKey();
    if (!apiKey) return;

    try {
        await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email,
                    password,
                    returnSecureToken: false
                })
            }
        );
    } catch (err) {
        console.error("Firebase user sync warning:", err.message);
    }
}

async function verifyWithFirebase(email, password) {
    const apiKey = getFirebaseApiKey();
    if (!apiKey) return false;

    try {
        const response = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email,
                    password,
                    returnSecureToken: false
                })
            }
        );
        return response.ok;
    } catch (err) {
        console.error("Firebase login verification warning:", err.message);
        return false;
    }
}

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: {
        message: "Too many attempts. Please try again later."
    }
});

router.patch("/profile", require("../middleware/authMiddleware").authenticateToken, authLimiter, async (req, res) => {
    const name = typeof req.body?.full_name === "string" ? req.body.full_name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body?.current_password;
    if (!name || name.length > 150 || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Enter a valid name and email address." });
    }
    try {
        const [[user]] = await db.execute("SELECT password, email FROM users WHERE id = ?", [req.user.id]);
        if (!user) return res.status(404).json({ message: "Account not found." });
        const emailChanged = email !== user.email.toLowerCase();
        if (emailChanged && (typeof password !== "string" || !(await bcrypt.compare(password, user.password)))) {
            return res.status(403).json({ message: "Enter your current password to change your email." });
        }
        await db.execute("UPDATE users SET full_name = ?, email = ? WHERE id = ?", [name, email, req.user.id]);
        if (emailChanged) await ensureFirebaseUser(email, password);
        res.json({ message: "Account updated.", user: { ...req.user, full_name: name, email } });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "That email is already used by another account." });
        res.status(500).json({ message: "Could not update your account. Please try again." });
    }
});

// Register a resident
router.post("/register", authLimiter, async (req, res) => {
    try {
        const settings = await getSettings();
        if (!settings.allow_registration || settings.maintenance_mode) {
            return res.status(503).json({ message: settings.maintenance_mode ? "Server is down or under construction" : "New resident registration is currently disabled." });
        }
        const { full_name, email, password } = req.body;

        if (
            typeof full_name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "All fields are required."
            });
        }

        const name = full_name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (
            !name ||
            name.length > 150 ||
            normalizedEmail.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                message: "Please enter a valid name and email."
            });
        }

        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password must have at least 8 characters and at most 72 bytes."
            });
        }

        const [existingUsers] = await db.execute(
            "SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1",
            [normalizedEmail]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await db.execute(
            `INSERT INTO users (full_name, email, password, role)
             VALUES (?, ?, ?, ?)`,
            [name, normalizedEmail, hashedPassword, "resident"]
        );

        await ensureFirebaseUser(normalizedEmail, password);

        res.status(201).json({
            message: "Registration successful."
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Email is already registered."
            });
        }

        console.error("Registration error:", error.message);

        res.status(500).json({
            message: "Registration failed."
        });
    }
});

// Log in

router.post("/login", authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Enter a valid email and password."
            });
        }

        const [users] = await db.execute(
            "SELECT * FROM users WHERE email = ?",
            [email.trim().toLowerCase()]
        );

        const user = users[0];

        let passwordValid = user ? await bcrypt.compare(password, user.password) : false;

        if (user && !passwordValid) {
            const firebaseValid = await verifyWithFirebase(user.email, password);
            if (firebaseValid) {
                const syncedHash = await bcrypt.hash(password, 12);
                await db.execute(
                    "UPDATE users SET password = ? WHERE id = ?",
                    [syncedHash, user.id]
                );
                passwordValid = true;
            }
        }

        if (!user || !passwordValid) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        if (user.role === "transport_coordinator") {
            return res.status(403).json({ message: "This account has been retired." });
        }
        const token = jwt.sign(
            {
                id: user.id
            },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: "1h"
            }
        );

        res.json({
            message: "Login successful.",
            token,
            user: {
                id: user.id,
                full_name: user.full_name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        res.status(500).json({
            message: "Login failed."
        });
    }
});

// Request password reset code
router.post("/forgot-password", authLimiter, async (req, res) => {
    try {
        const { email } = req.body;

        if (typeof email !== "string") {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (
            !normalizedEmail ||
            normalizedEmail.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        await ensurePasswordResetsTable();

        const [users] = await db.execute(
            "SELECT id, email FROM users WHERE LOWER(email) = ? LIMIT 1",
            [normalizedEmail]
        );

        const user = users[0];

        if (!user) {
            return res.status(404).json({
                message: "No account found with that email address."
            });
        }

        const resetCode = crypto.randomInt(100000, 1000000).toString();
        const tokenHash = hashResetCode(resetCode);

        await db.execute(
            "UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL",
            [user.id]
        );

        await db.execute(
            `INSERT INTO password_resets (user_id, token_hash, expires_at)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
            [user.id, tokenHash]
        );

        res.json({
            message: "Password reset code generated. It expires in 15 minutes.",
            ...(!process.env.SMTP_HOST ? { resetCode } : {})
        });
    } catch (error) {
        console.error("Forgot password error:", error.message);

        res.status(500).json({
            message: "Unable to process password reset request."
        });
    }
});

// Reset password using verification code
router.post("/reset-password", authLimiter, async (req, res) => {
    try {
        const { email, code, newPassword } = req.body;

        if (
            typeof email !== "string" ||
            typeof code !== "string" ||
            typeof newPassword !== "string"
        ) {
            return res.status(400).json({
                message: "Email, reset code, and new password are required."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const trimmedCode = code.trim();

        if (
            !normalizedEmail ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
            !/^\d{6}$/.test(trimmedCode)
        ) {
            return res.status(400).json({
                message: "Please enter a valid email and 6-digit reset code."
            });
        }

        if (
            newPassword.length < 8 ||
            Buffer.byteLength(newPassword, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Password must have at least 8 characters and at most 72 bytes."
            });
        }

        await ensurePasswordResetsTable();

        const [users] = await db.execute(
            "SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1",
            [normalizedEmail]
        );

        const user = users[0];

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired reset code."
            });
        }

        const tokenHash = hashResetCode(trimmedCode);

        const [resets] = await db.execute(
            `SELECT id FROM password_resets
             WHERE user_id = ?
               AND token_hash = ?
               AND used_at IS NULL
               AND expires_at > NOW()
             ORDER BY id DESC
             LIMIT 1`,
            [user.id, tokenHash]
        );

        const resetRecord = resets[0];

        if (!resetRecord) {
            return res.status(400).json({
                message: "Invalid or expired reset code."
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 12);

        await db.execute(
            "UPDATE users SET password = ? WHERE id = ?",
            [hashedPassword, user.id]
        );

        await db.execute(
            "UPDATE password_resets SET used_at = NOW() WHERE id = ?",
            [resetRecord.id]
        );

        res.json({
            message: "Password reset successful. You can now sign in."
        });
    } catch (error) {
        console.error("Reset password error:", error.message);

        res.status(500).json({
            message: "Unable to reset password."
        });
    }
});

// Verify email exists and ensure Firebase Auth user before sending Firebase reset link
router.post("/prepare-firebase-reset", authLimiter, async (req, res) => {
    try {
        const { email } = req.body;

        if (typeof email !== "string") {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (
            !normalizedEmail ||
            normalizedEmail.length > 255 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                message: "Please enter a valid email address."
            });
        }

        const [users] = await db.execute(
            "SELECT id, email FROM users WHERE LOWER(email) = ? LIMIT 1",
            [normalizedEmail]
        );

        if (users.length === 0) {
            return res.status(404).json({
                message: "No account found with that email address."
            });
        }

        const tempPassword = crypto.randomBytes(24).toString("hex");
        await ensureFirebaseUser(normalizedEmail, tempPassword);

        res.json({
            message: "Ready to send Firebase password reset link."
        });
    } catch (error) {
        console.error("Prepare Firebase reset error:", error.message);

        res.status(500).json({
            message: "Unable to process password reset request."
        });
    }
});

module.exports = router;