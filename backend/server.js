require("dotenv").config();

const path = require("node:path");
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
const isProduction = process.env.NODE_ENV === "production";
const PORT = Number(process.env.PORT || 5000);

if (!isProduction) {
    app.use(cors({ origin: "http://localhost:5173" }));
}

app.use(express.json());
app.use("/api/portal-tools", portalToolsRoutes);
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
app.use("/api/smart-assistant", smartAssistantRoutes);

app.get("/api/health", async (req, res) => {
    try {
        await db.query("SELECT 1");

        res.json({
            status: "success",
            database: "connected"
        });
    } catch (error) {
        console.error("Database health check failed:", error.message);

        res.status(503).json({
            status: "error",
            database: "unavailable"
        });
    }
});

app.use("/api", (req, res) => {
    res.status(404).json({ message: "API endpoint not found." });
});

if (isProduction) {
    const frontendDist = path.join(__dirname, "..", "frontend", "dist");
    app.use(express.static(frontendDist));
} else {
    app.get("/", (req, res) => {
        res.json({
            message: "Welcome to AlagaLink API",
            status: "Server is running"
        });
    });
}

async function startServer() {
    try {
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing.");
        }

        if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
            throw new Error("PORT must be an integer between 1 and 65535.");
        }

        await db.query("SELECT 1");
        console.log("MySQL database connected successfully");

        const host = isProduction ? "0.0.0.0" : undefined;
        const server = app.listen(PORT, host);

        server.once("listening", () => {
            console.log(`AlagaLink server running on port ${PORT}`);
        });

        server.once("error", (error) => {
            console.error("Could not start AlagaLink:", error.message);
            process.exit(1);
        });
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();