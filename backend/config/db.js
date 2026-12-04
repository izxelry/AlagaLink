require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const mysql = require("mysql2/promise");

const localHosts = ["localhost", "127.0.0.1", "::1"];
const isLocalHost = localHosts.includes(process.env.DB_HOST);

function resolveCaCertificate() {
    if (process.env.DB_CA) {
        return process.env.DB_CA.replace(/\\n/g, "\n");
    }

    if (process.env.DB_CA_PATH) {
        const candidates = path.isAbsolute(process.env.DB_CA_PATH)
            ? [process.env.DB_CA_PATH]
            : [
                path.resolve(process.cwd(), process.env.DB_CA_PATH),
                path.resolve(__dirname, "..", "..", process.env.DB_CA_PATH),
                path.resolve(__dirname, "..", process.env.DB_CA_PATH)
            ];

        for (const candidate of candidates) {
            if (fs.existsSync(candidate)) {
                return fs.readFileSync(candidate, "utf8");
            }
        }

        if (process.env.VERCEL) {
            console.warn(`DB_CA_PATH file not found (${process.env.DB_CA_PATH}); falling back to system CA store.`);
            return undefined;
        }

        throw new Error(`DB_CA_PATH file not found: ${process.env.DB_CA_PATH}`);
    }

    return undefined;
}

const ca = resolveCaCertificate();
const useTls = process.env.MYSQL_TLS
    ? process.env.MYSQL_TLS.toLowerCase() === "true"
    : !isLocalHost;

const ssl = useTls
    ? {
        minVersion: "TLSv1.2",
        rejectUnauthorized: true,
        ...(ca ? { ca } : {})
    }
    : undefined;

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: isLocalHost,
    ...(ssl ? { ssl } : {}),
    waitForConnections: true,
    connectionLimit: 10
});

module.exports = pool;
