const express = require("express");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

// Current user profile
router.get("/profile", authenticateToken, (req, res) => {
    res.json({
        user: req.user
    });
});

// Resident dashboard
router.get(
    "/resident",
    authenticateToken,
    authorizeRoles("resident"),
    (req, res) => {
        res.set("Cache-Control", "private, no-store").json({
            message: "Welcome to the Resident Dashboard",
            user: req.user,
            settings: req.settings
        });
    }
);

// Health center staff dashboard
router.get(
    "/staff",
    authenticateToken,
    authorizeRoles("staff"),
    (req, res) => {
        res.json({
            message: "Welcome to the Health Center Staff Dashboard",
            user: req.user
        });
    }
);

// Admin dashboard
router.get(
    "/admin",
    authenticateToken,
    authorizeRoles("admin"),
    (req, res) => {
        res.json({
            message: "Welcome to the Administrator Dashboard",
            user: req.user
        });
    }
);

module.exports = router;
