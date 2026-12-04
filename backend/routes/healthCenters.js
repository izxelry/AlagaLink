const express = require("express");
const db = require("../config/db");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

function validateCenter(body) {
    const {
        name,
        barangay,
        address,
        contact_number = "",
        status = "active"
    } = body || {};

    return (
        typeof name === "string" &&
        name.trim().length > 0 &&
        name.trim().length <= 150 &&
        typeof barangay === "string" &&
        barangay.trim().length > 0 &&
        barangay.trim().length <= 100 &&
        typeof address === "string" &&
        address.trim().length > 0 &&
        address.trim().length <= 255 &&
        typeof contact_number === "string" &&
        contact_number.length <= 30 &&
        ["active", "inactive"].includes(status)
    );
}

// View health centers
router.get(
    "/",
    authorizeRoles("admin", "resident", "staff", "transport_coordinator"),
    async (req, res) => {
        try {
            let sql = "SELECT * FROM health_centers";

            if (req.user.role !== "admin") {
                sql += " WHERE status = 'active'";
            }

            sql += " ORDER BY name ASC";

            const [centers] = await db.execute(sql);

            res.json(centers);

        } catch (error) {
            console.error(error.message);

            res.status(500).json({
                message: "Failed to retrieve health centers."
            });
        }
    }
);

// Add health center
router.post(
    "/",
    authorizeRoles("admin"),
    async (req, res) => {
        try {
            if (!validateCenter(req.body)) {
                return res.status(400).json({
                    message: "Please provide valid health center information."
                });
            }

            const {
                name,
                barangay,
                address,
                contact_number = "",
                status = "active"
            } = req.body;

            const [result] = await db.execute(
                `INSERT INTO health_centers
                (name, barangay, address, contact_number, status)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    name.trim(),
                    barangay.trim(),
                    address.trim(),
                    contact_number.trim(),
                    status
                ]
            );

            res.status(201).json({
                message: "Health center added successfully.",
                id: result.insertId
            });

        } catch (error) {
            console.error(error.message);

            res.status(500).json({
                message: "Failed to add health center."
            });
        }
    }
);

// Update health center
router.put(
    "/:id",
    authorizeRoles("admin"),
    async (req, res) => {
        try {
            if (!validateCenter(req.body)) {
                return res.status(400).json({
                    message: "Please provide valid health center information."
                });
            }

            const {
                name,
                barangay,
                address,
                contact_number = "",
                status = "active"
            } = req.body;

            const [result] = await db.execute(
                `UPDATE health_centers
                 SET name = ?,
                     barangay = ?,
                     address = ?,
                     contact_number = ?,
                     status = ?
                 WHERE id = ?`,
                [
                    name.trim(),
                    barangay.trim(),
                    address.trim(),
                    contact_number.trim(),
                    status,
                    req.params.id
                ]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Health center not found."
                });
            }

            res.json({
                message: "Health center updated successfully."
            });

        } catch (error) {
            console.error(error.message);

            res.status(500).json({
                message: "Failed to update health center."
            });
        }
    }
);

// Delete health center
router.delete(
    "/:id",
    authorizeRoles("admin"),
    async (req, res) => {
        try {
            const [result] = await db.execute(
                "DELETE FROM health_centers WHERE id = ?",
                [req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Health center not found."
                });
            }

            res.json({
                message: "Health center deleted successfully."
            });

        } catch (error) {
            if (error.code === "ER_ROW_IS_REFERENCED_2") {
                return res.status(409).json({
                    message: "This health center has associated records. Set its status to inactive instead."
                });
            }

            console.error(error.message);

            res.status(500).json({
                message: "Failed to delete health center."
            });
        }
    }
);

module.exports = router;