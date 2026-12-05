const { getSettings } = require("../services/settings");
const express = require("express");
const db = require("../config/db");
const {
    authenticateToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(
    authenticateToken,
    authorizeRoles("resident", "staff", "admin")
);

function positiveInt(value) {
    const number = Number(value);
    return /^\d+$/.test(String(value)) &&
        Number.isSafeInteger(number) &&
        number > 0 &&
        number <= 2147483647
        ? number
        : null;
}

function dependentFields(body) {
    const limits = {
        full_name: 150,
        relationship: 50,
        yellow_card_reference: 80
    };

    const fields = Object.entries(limits).map(([key, limit]) => {
        const value = body?.[key];
        if (typeof value !== "string") return null;

        const trimmed = value.trim();
        return trimmed.length > 0 && trimmed.length <= limit
            ? trimmed
            : null;
    });

    return fields.includes(null) ? null : fields;
}

function recordScope(user) {
    return user.role === "resident"
        ? { sql: " AND resident_id = ?", params: [user.id] }
        : { sql: "", params: [] };
}

function recordConflict(res) {
    return res.status(409).json({
        message: "This record is unavailable or has changed. Reload the list and try again."
    });
}

router.get("/", async (req, res, next) => {
    try {
        const scope = recordScope(req.user);
        const [rows] = await db.execute(
            `SELECT d.id, d.resident_id, d.full_name,
                    d.relationship, d.yellow_card_reference,
                    d.status, d.revision, u.full_name AS resident_name
             FROM dependents d
             JOIN users u ON u.id = d.resident_id
             WHERE 1 = 1${scope.sql}
             ORDER BY d.id DESC`,
            scope.params
        );

        res.json(rows);
    } catch (error) {
        next(error);
    }
});

router.post("/", async (req, res, next) => {
    try {
        const settings = await getSettings();
        const fields = dependentFields(req.body);
        const residentId = req.user.role === "resident"
            ? req.user.id
            : positiveInt(req.body?.resident_id);

        if (!fields || !residentId) {
            return res.status(400).json({
                message: "Enter valid dependent details and a resident account ID."
            });
        }

        const [result] = await db.execute(
            `INSERT INTO dependents
                (resident_id, full_name, relationship, yellow_card_reference, status)
             SELECT id, ?, ?, ?, ?
             FROM users
             WHERE id = ? AND role = 'resident'`,
            [...fields, settings.require_dependent_approval ? "pending" : "approved", residentId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                message: "No resident account matches that ID."
            });
        }

        res.status(201).json({
            message: settings.require_dependent_approval ? "Dependent added and submitted for review." : "Dependent added and approved."
        });
    } catch (error) {
        next(error);
    }
});

router.put("/:id", async (req, res, next) => {
    try {
        const id = positiveInt(req.params.id);
        const revision = positiveInt(req.body?.revision);
        const settings = await getSettings();
        const fields = dependentFields(req.body);

        if (!id || !revision || !fields) {
            return res.status(400).json({
                message: "Enter valid dependent details."
            });
        }

        const scope = recordScope(req.user);
        const [result] = await db.execute(
            `UPDATE dependents
             SET full_name = ?, relationship = ?, yellow_card_reference = ?,
                 status = ?, reviewed_by = NULL, reviewed_at = NULL,
                 revision = revision + 1
             WHERE id = ? AND revision = ?${scope.sql}`,
            [...fields, settings.require_dependent_approval ? "pending" : "approved", id, revision, ...scope.params]
        );

        if (result.affectedRows === 0) return recordConflict(res);

        res.json({ message: settings.require_dependent_approval ? "Dependent updated and sent for review." : "Dependent updated and approved." });
    } catch (error) {
        next(error);
    }
});

router.patch(
    "/:id/review",
    authorizeRoles("staff", "admin"),
    async (req, res, next) => {
        try {
            const id = positiveInt(req.params.id);
            const revision = positiveInt(req.body?.revision);
            const status = req.body?.status;

            if (!id || !revision || !["approved", "rejected"].includes(status)) {
                return res.status(400).json({
                    message: "Choose Approve or Reject for a pending record."
                });
            }

            const [result] = await db.execute(
                `UPDATE dependents
                 SET status = ?, reviewed_by = ?, reviewed_at = UTC_TIMESTAMP(),
                     revision = revision + 1
                 WHERE id = ? AND revision = ? AND status = 'pending'`,
                [status, req.user.id, id, revision]
            );

            if (result.affectedRows === 0) return recordConflict(res);

            res.json({ message: `Dependent ${status}.` });
        } catch (error) {
            next(error);
        }
    }
);

router.delete("/:id", async (req, res, next) => {
    try {
        const id = positiveInt(req.params.id);
        const revision = positiveInt(req.query.revision);

        if (!id || !revision) {
            return res.status(400).json({ message: "Invalid dependent record." });
        }

        const scope = recordScope(req.user);
        const [result] = await db.execute(
            `DELETE FROM dependents
             WHERE id = ? AND revision = ?${scope.sql}`,
            [id, revision, ...scope.params]
        );

        if (result.affectedRows === 0) return recordConflict(res);

        res.json({ message: "Dependent removed." });
    } catch (error) {
        if (error.code === "ER_ROW_IS_REFERENCED_2") {
            return res.status(409).json({
                message: "This dependent is linked to another record and cannot be removed."
            });
        }

        next(error);
    }
});

router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    console.error("Dependent request failed:", error.code || error.name);
    res.status(500).json({ message: "The dependent request failed." });
});

module.exports = router;