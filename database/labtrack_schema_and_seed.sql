-- ============================================================================
-- LabTrack — Laboratory Appointment and Equipment Management System
-- Database Schema & Safe Seed Data Export
-- Course: ITEC 116 — Systems Integration and Architecture II
-- Instructor: Sir John Vincent Dallego
-- Student: Prince Harvey Z. Nagtalon (Student ID: 202310536)
-- Target RDBMS: MySQL 8.x / MariaDB 10.x/11.x (InnoDB, utf8mb4)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `labtrack_db` 
  CHARACTER SET utf8mb4 
  COLLATE utf8mb4_unicode_ci;

USE `labtrack_db`;

SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. Table: users
-- Stores system actors and administrative custodians.
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(150) NOT NULL,
  `passwordHash` VARCHAR(255) NOT NULL,
  `firstName` VARCHAR(80) NOT NULL,
  `lastName` VARCHAR(80) NOT NULL,
  `role` VARCHAR(20) NOT NULL DEFAULT 'STUDENT',
  `department` VARCHAR(100) NULL DEFAULT NULL,
  `isActive` TINYINT(1) NOT NULL DEFAULT 1,
  `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Table: laboratories
-- Stores physical facility rooms, workstation capacity, and operational status.
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `laboratories`;
CREATE TABLE `laboratories` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `laboratoryCode` VARCHAR(50) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `location` VARCHAR(100) NOT NULL,
  `capacity` INT NOT NULL,
  `description` TEXT NULL DEFAULT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
  `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_laboratories_code` (`laboratoryCode`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Table: equipment
-- Stores apparatus, computing equipment, and network hardware.
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `equipment`;
CREATE TABLE `equipment` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `assetCode` VARCHAR(60) NOT NULL,
  `equipmentName` VARCHAR(150) NOT NULL,
  `category` VARCHAR(80) NOT NULL,
  `laboratoryId` INT NULL DEFAULT NULL,
  `condition` VARCHAR(20) NOT NULL DEFAULT 'GOOD',
  `availabilityStatus` VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
  `description` TEXT NULL DEFAULT NULL,
  `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_equipment_asset_code` (`assetCode`),
  KEY `FK_equipment_laboratory` (`laboratoryId`),
  CONSTRAINT `FK_equipment_laboratory` 
    FOREIGN KEY (`laboratoryId`) 
    REFERENCES `laboratories` (`id`) 
    ON DELETE SET NULL 
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Table: appointments
-- Stores time-window bookings for laboratory facilities.
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `appointments`;
CREATE TABLE `appointments` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `laboratoryId` INT NOT NULL,
  `requesterName` VARCHAR(100) NOT NULL,
  `requesterEmail` VARCHAR(150) NOT NULL,
  `appointmentDate` VARCHAR(10) NOT NULL,
  `startTime` VARCHAR(8) NOT NULL,
  `endTime` VARCHAR(8) NOT NULL,
  `purpose` TEXT NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  `userId` INT NULL DEFAULT NULL,
  `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updatedAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `IDX_appointments_date` (`appointmentDate`),
  KEY `IDX_appointments_lab_date_times` (`laboratoryId`, `appointmentDate`, `startTime`, `endTime`),
  KEY `FK_appointments_laboratory` (`laboratoryId`),
  KEY `FK_appointments_user` (`userId`),
  CONSTRAINT `FK_appointments_laboratory` 
    FOREIGN KEY (`laboratoryId`) 
    REFERENCES `laboratories` (`id`) 
    ON DELETE RESTRICT 
    ON UPDATE CASCADE,
  CONSTRAINT `FK_appointments_user` 
    FOREIGN KEY (`userId`) 
    REFERENCES `users` (`id`) 
    ON DELETE SET NULL 
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Table: appointment_equipment
-- Junction table linking appointments with reserved apparatus items.
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `appointment_equipment`;
CREATE TABLE `appointment_equipment` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `appointmentId` INT NOT NULL,
  `equipmentId` INT NOT NULL,
  `createdAt` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `UQ_appointment_equipment` (`appointmentId`, `equipmentId`),
  KEY `FK_ae_equipment` (`equipmentId`),
  CONSTRAINT `FK_ae_appointment` 
    FOREIGN KEY (`appointmentId`) 
    REFERENCES `appointments` (`id`) 
    ON DELETE CASCADE 
    ON UPDATE CASCADE,
  CONSTRAINT `FK_ae_equipment` 
    FOREIGN KEY (`equipmentId`) 
    REFERENCES `equipment` (`id`) 
    ON DELETE RESTRICT 
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- SAFE SEED DATA (Non-sensitive demonstration data)
-- Demo password for seeded accounts: Password123! (bcrypt salted hash, 10 rounds)
-- ============================================================================

-- 1. Seeded System Users (Admin, Faculty, Student)
INSERT INTO `users` (`id`, `email`, `passwordHash`, `firstName`, `lastName`, `role`, `department`, `isActive`) VALUES
(1, 'admin@labtrack.edu', '$2a$10$MiyX52Vf68GgIfySakK9fuvCHqMy.lVolvj6q0mpz7tXJVs4j4epi', 'System', 'Administrator', 'ADMIN', 'Information Technology Department', 1),
(2, 'faculty@labtrack.edu', '$2a$10$MiyX52Vf68GgIfySakK9fuvCHqMy.lVolvj6q0mpz7tXJVs4j4epi', 'Maria', 'Santos', 'FACULTY', 'College of Engineering and Information Technology', 1),
(3, 'student@labtrack.edu', '$2a$10$MiyX52Vf68GgIfySakK9fuvCHqMy.lVolvj6q0mpz7tXJVs4j4epi', 'Prince Harvey', 'Nagtalon', 'STUDENT', 'BS Information Technology', 1);

-- 2. Computer and Engineering Laboratories
INSERT INTO `laboratories` (`id`, `laboratoryCode`, `name`, `location`, `capacity`, `description`, `status`) VALUES
(1, 'COMLAB-1', 'Computer Laboratory 1', 'Science & Technology Bldg Room 301', 40, 'Primary computer laboratory equipped for networking and software systems development', 'AVAILABLE'),
(2, 'COMLAB-2', 'Computer Laboratory 2', 'Science & Technology Bldg Room 302', 40, 'General computing and multimedia production lab', 'AVAILABLE'),
(3, 'NETLAB-1', 'Network & Systems Architecture Lab', 'Engineering Bldg Room 204', 30, 'Specialized lab with Cisco rack servers, patch panels, and switch stacks', 'AVAILABLE'),
(4, 'ELECLAB-1', 'Digital Electronics Laboratory', 'Engineering Bldg Room 105', 25, 'Electronics laboratory with oscilloscopes, power supplies, and logic analyzers', 'MAINTENANCE');

-- 3. Apparatus & Computing Equipment
INSERT INTO `equipment` (`id`, `assetCode`, `equipmentName`, `category`, `laboratoryId`, `condition`, `availabilityStatus`, `description`) VALUES
(1, 'EQ-CS-2960-01', 'Cisco Catalyst 2960-X 24-Port Switch', 'Networking', 3, 'GOOD', 'AVAILABLE', 'Managed Gigabit Ethernet switch for routing topology demonstration'),
(2, 'EQ-CS-2911-01', 'Cisco Integrated Services Router 2911', 'Networking', 3, 'GOOD', 'AVAILABLE', 'Enterprise ISR router supporting voice and gigabit WAN simulation'),
(3, 'EQ-PC-DELL-01', 'Dell OptiPlex 7090 Tower Workstation', 'Computing', 1, 'GOOD', 'AVAILABLE', 'Intel Core i7, 16GB RAM, 512GB NVMe SSD student workstation'),
(4, 'EQ-PC-DELL-02', 'Dell OptiPlex 7090 Tower Workstation', 'Computing', 1, 'GOOD', 'AVAILABLE', 'Intel Core i7, 16GB RAM, 512GB NVMe SSD student workstation'),
(5, 'EQ-PRJ-EPS-01', 'Epson PowerLite Overhead Projector', 'Audio-Visual', 1, 'GOOD', 'AVAILABLE', 'Ceiling-mounted 3LCD high-lumen classroom projector'),
(6, 'EQ-OSC-RIG-01', 'Rigol DS1054Z Digital Oscilloscope', 'Electronics', 4, 'NEEDS_REPAIR', 'MAINTENANCE', '50 MHz 4-channel digital storage oscilloscope scheduled for calibration');

-- 4. Sample Academic Appointments
INSERT INTO `appointments` (`id`, `laboratoryId`, `requesterName`, `requesterEmail`, `appointmentDate`, `startTime`, `endTime`, `purpose`, `status`, `userId`) VALUES
(1, 1, 'Engr. Maria Santos', 'faculty@labtrack.edu', '2026-12-02', '08:00', '11:00', 'ITEC 116 Systems Integration Midterm Lab Practical', 'CONFIRMED', 2),
(2, 3, 'Prof. Alex Gomez', 'alex.gomez@cvsu.edu.ph', '2026-12-02', '13:00', '16:00', 'Cisco Packet Tracer Physical Rack Deployment Activity', 'PENDING', 1),
(3, 1, 'Prince Harvey Nagtalon', 'student@labtrack.edu', '2026-12-03', '10:00', '12:00', 'Inter-Collegiate Coding Competition Briefing', 'CANCELLED', 3);

-- 5. Equipment Reservation Junction Data
INSERT INTO `appointment_equipment` (`id`, `appointmentId`, `equipmentId`) VALUES
(1, 1, 3),
(2, 1, 5),
(3, 2, 1),
(4, 2, 2);
