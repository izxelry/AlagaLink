require("dotenv").config();

const mysql = require("mysql2/promise");

const localHosts = ["localhost", "127.0.0.1", "::1"];

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: localHosts.includes(process.env.DB_HOST),
    waitForConnections: true,
    connectionLimit: 10
});

module.exports = pool;