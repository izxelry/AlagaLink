const express = require("express");
const db = require("../config/db");

const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticateToken);

const categories = [
    "medical",
    "dental",
    "medicine_refill",
    "animal_bite_followup"
];

function validateService(body) {
    const {
        health_center_id,
        service_name,
        category,
        description = "",
        status = "active"
    } = body || {};

    return (
        Number.isSafeInteger(Number(health_center_id)) &&
        Number(health_center_id) > 0 &&
        typeof service_name === "string" &&
        service_name.trim().length > 0 &&
        service_name.trim().length <= 150 &&
        categories.includes(category) &&
        typeof description === "string" &&
        description.length <= 2000 &&
        ["active", "inactive"].includes(status)
    );
}

function handleDatabaseError(error, res) {
    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
            message: "This service already exists in the selected health center."
        });
    }

    if (error.code === "ER_NO_REFERENCED_ROW_2") {
        return res.status(400).json({
            message: "Selected health center does not exist."
        });
    }

    if (error.code === "ER_ROW_IS_REFERENCED_2") {
        return res.status(409).json({
            message: "This service has associated records. Set it to inactive instead."
        });
    }

    console.error(error.message);

    return res.status(500).json({
        message: "A database operation failed."
    });
}

// View health services

router.get(
    "/",
    authorizeRoles("admin", "staff", "resident"),
    async (req, res) => {
        try {
            let sql = `
                SELECT
                    hs.*,
                    hc.name AS health_center_name,
                    hc.barangay
                FROM health_services hs
                INNER JOIN health_centers hc
                    ON hs.health_center_id = hc.id
            `;

            if (req.user.role === "resident") {
                sql += `
                    WHERE hs.status = 'active'
                    AND hc.status = 'active'
                `;
            }

            sql += " ORDER BY hc.name, hs.service_name";

            const [services] = await db.execute(sql);

            res.json(services);

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

// Add health service

router.post(
    "/",
    authorizeRoles("admin", "staff"),
    async (req, res) => {
        try {
            if (!validateService(req.body)) {
                return res.status(400).json({
                    message: "Please provide valid service information."
                });
            }

            const {
                health_center_id,
                service_name,
                category,
                description = "",
                status = "active"
            } = req.body;

            const [result] = await db.execute(
                `INSERT INTO health_services
                (
                    health_center_id,
                    service_name,
                    category,
                    description,
                    status
                )
                VALUES (?, ?, ?, ?, ?)`,
                [
                    Number(health_center_id),
                    service_name.trim(),
                    category,
                    description.trim(),
                    status
                ]
            );

            res.status(201).json({
                message: "Health service added successfully.",
                id: result.insertId
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

// Update health service

router.put(
    "/:id",
    authorizeRoles("admin", "staff"),
    async (req, res) => {
        try {
            if (!validateService(req.body)) {
                return res.status(400).json({
                    message: "Please provide valid service information."
                });
            }

            const {
                health_center_id,
                service_name,
                category,
                description = "",
                status = "active"
            } = req.body;

            const [result] = await db.execute(
                `UPDATE health_services
                SET health_center_id = ?,
                    service_name = ?,
                    category = ?,
                    description = ?,
                    status = ?
                WHERE id = ?`,
                [
                    Number(health_center_id),
                    service_name.trim(),
                    category,
                    description.trim(),
                    status,
                    req.params.id
                ]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Health service not found."
                });
            }

            res.json({
                message: "Health service updated successfully."
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

// Delete health service

router.delete(
    "/:id",
    authorizeRoles("admin", "staff"),
    async (req, res) => {
        try {
            const [result] = await db.execute(
                "DELETE FROM health_services WHERE id = ?",
                [req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: "Health service not found."
                });
            }

            res.json({
                message: "Health service deleted successfully."
            });

        } catch (error) {
            handleDatabaseError(error, res);
        }
    }
);

module.exports = router;