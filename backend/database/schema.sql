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
    queue_status ENUM('waiting', 'called', 'served') NULL,
    checked_in_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS health_services (
    id INT AUTO_INCREMENT PRIMARY KEY,
    health_center_id INT NOT NULL,

    service_name VARCHAR(150) NOT NULL,

    category ENUM(
        'medical',
        'dental',
        'medicine_refill',
        'animal_bite_followup'
    ) NOT NULL,

    description TEXT,

    status ENUM('active', 'inactive')
        NOT NULL DEFAULT 'active',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (health_center_id)
        REFERENCES health_centers(id)
        ON DELETE RESTRICT,

    UNIQUE KEY unique_center_service (
        health_center_id,
        service_name
    )
);

CREATE TABLE IF NOT EXISTS appointment_schedules (
    id INT AUTO_INCREMENT PRIMARY KEY,

    health_service_id INT NOT NULL,

    appointment_date DATE NOT NULL,

    start_time TIME NOT NULL,

    end_time TIME NOT NULL,

    max_slots INT NOT NULL,

    status ENUM('open', 'closed')
        NOT NULL DEFAULT 'open',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (health_service_id)
        REFERENCES health_services(id)
        ON DELETE RESTRICT,

    UNIQUE KEY unique_schedule (
        health_service_id,
        appointment_date,
        start_time,
        end_time
    ),

    CHECK (max_slots > 0),

    CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS dependents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    resident_id INT NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    relationship VARCHAR(50) NOT NULL,
    yellow_card_reference VARCHAR(80) NOT NULL,
    status ENUM('pending', 'approved', 'rejected')
        NOT NULL DEFAULT 'pending',
    reviewed_by INT NULL,
    reviewed_at DATETIME NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 1,

    FOREIGN KEY (resident_id) REFERENCES users(id)
        ON DELETE RESTRICT,
    FOREIGN KEY (reviewed_by) REFERENCES users(id)
        ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    schedule_id INT NOT NULL,
    resident_id INT NOT NULL,
    dependent_id INT NULL,
    status ENUM('confirmed', 'cancelled', 'completed')
        NOT NULL DEFAULT 'confirmed',
    queue_status ENUM('waiting', 'called', 'served') NULL,
    checked_in_at DATETIME NULL,
    refill_status ENUM('ready', 'collected') NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    KEY idx_appointments_schedule_status (schedule_id, status),
    KEY idx_appointments_resident (resident_id),

    FOREIGN KEY (schedule_id)
        REFERENCES appointment_schedules(id) ON DELETE RESTRICT,
    FOREIGN KEY (resident_id)
        REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (dependent_id)
        REFERENCES dependents(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS post_visit_care (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL,
    recorded_by INT NOT NULL,
    kind ENUM('follow_up', 'referral') NOT NULL,
    follow_up_date DATE NULL,
    referral_center_id INT NULL,
    instructions VARCHAR(500) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    KEY idx_post_visit_appointment (appointment_id),
    FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE RESTRICT,
    FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE RESTRICT,
    FOREIGN KEY (referral_center_id) REFERENCES health_centers(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transport_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_id INT NOT NULL,
    pickup_address VARCHAR(255) NOT NULL,
    contact_number VARCHAR(30) NOT NULL,
    status ENUM('pending', 'approved', 'declined', 'needs_reconfirmation')
        NOT NULL DEFAULT 'pending',
    pickup_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_transport_appointment (appointment_id),
    FOREIGN KEY (appointment_id)
        REFERENCES appointments(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS password_resets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    KEY idx_password_resets_user_token (user_id, token_hash),
    FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;