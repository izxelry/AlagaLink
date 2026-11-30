CREATE DATABASE IF NOT EXISTS alagalink_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE alagalink_db;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    role ENUM(
        'resident',
        'staff',
        'transport_coordinator',
        'admin'
    ) NOT NULL DEFAULT 'resident',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);