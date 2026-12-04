const app = require("./app");
const db = require("./config/db");

const PORT = Number(process.env.PORT || 5000);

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

        const server = app.listen(PORT);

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
