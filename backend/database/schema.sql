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

UPDATE users
SET role = 'admin'
WHERE email = 'admin@example.com';

UPDATE users
SET role = 'staff'
WHERE email = 'staff@example.com';

UPDATE users
SET role = 'transport_coordinator'
WHERE email = 'transport@example.com';

SELECT id, full_name, email, role
FROM users;

CREATE TABLE IF NOT EXISTS health_centers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    barangay VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    contact_number VARCHAR(30),
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);