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

const app = express();

app.use(cors({
    origin: "http://localhost:5173"
}));

app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/health-centers", healthCenterRoutes);
app.use("/api/health-services", healthServiceRoutes);
app.use("/api/appointment-schedules", appointmentScheduleRoutes);
app.use("/api/dependents", dependentRoutes);
app.use("/api/transport-requests", transportRequestRoutes);
app.use("/api/visit-queue", visitQueueRoutes);
app.use("/api/medicine-refills", medicineRefillRoutes);
app.use("/api/post-visit-care", postVisitCareRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/appointments", (req, res, next) => {
    console.log("APPOINTMENTS HIT", req.method, req.originalUrl);
    next();
});

// Main API
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to AlagaLink API",
        status: "Server is running"
    });
});

// Database health check
app.get("/api/health", async (req, res) => {
    try {
        await db.query("SELECT 1");

        res.json({
            status: "success",
            database: "connected"
        });

    } catch (error) {
        console.error(error.message);

        res.status(503).json({
            status: "error",
            database: "unavailable"
        });
    }
});

const PORT = process.env.PORT || 5000;

async function startServer() {
    try {
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing.");
        }

        await db.query("SELECT 1");

        console.log("MySQL database connected successfully");

        app.listen(PORT, () => {
            console.log(`AlagaLink server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
}

startServer();