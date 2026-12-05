require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./config/db");

const authRoutes = require("./routes/auth");
const dashboardRoutes = require("./routes/dashboard");
const healthCenterRoutes = require("./routes/healthCenters");
const healthServiceRoutes = require("./routes/healthServices");
const appointmentScheduleRoutes = require("./routes/appointmentSchedules");
const dependentRoutes = require("./routes/dependents");
const appointmentRoutes = require("./routes/appointments");
const transportRequestRoutes = require("./routes/transportRequests");
const visitQueueRoutes = require("./routes/visitQueue");
const medicineRefillRoutes = require("./routes/medicineRefills");
const postVisitCareRoutes = require("./routes/postVisitCare");
const portalToolsRoutes = require("./routes/portalTools");
const smartAssistantRoutes = require("./routes/smartAssistant");

const app = express();

if (process.env.VERCEL || process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

const corsOrigin = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean)
    : process.env.VERCEL
        ? true
        : "http://localhost:5173";

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get("/api/public-settings", async (req, res) => {
    try {
        const settings = await require("./services/settings").getSettings();
        res.set("Cache-Control", "no-store");
        res.json(settings);
    } catch {
        res.status(503).json({ message: "Portal settings are temporarily unavailable." });
    }
});
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/health-centers", healthCenterRoutes);
app.use("/api/health-services", healthServiceRoutes);
app.use("/api/appointment-schedules", appointmentScheduleRoutes);
app.use("/api/dependents", dependentRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/transport-requests", transportRequestRoutes);
app.use("/api/visit-queue", visitQueueRoutes);
app.use("/api/medicine-refills", medicineRefillRoutes);
app.use("/api/post-visit-care", postVisitCareRoutes);
app.use("/api/portal-tools", portalToolsRoutes);
app.use("/api/smart-assistant", smartAssistantRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "Welcome to AlagaLink API",
        status: "Server is running"
    });
});

app.get("/api/health", async (req, res) => {
    try {
        await db.query("SELECT 1");
        res.json({ status: "success", database: "connected" });
    } catch (error) {
        console.error("Database health check failed:", error.message);
        res.status(503).json({ status: "error", database: "unavailable" });
    }
});

app.use("/api", (req, res) => {
    res.status(404).json({ message: "API endpoint not found." });
});

module.exports = app;
