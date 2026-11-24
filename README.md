# LabTrack — Laboratory Appointment & Equipment Management System

**Course:** ITEC 116 — Systems Integration and Architecture II  
**Institution:** Cavite State University (CvSU) — Imus Campus  
**Instructor:** Sir John Vincent Dallego  
**Author:** Prince Harvey Z. Nagtalon (Student ID: `202310536`)  
**Repository:** [https://github.com/hrvy821/LABTRACK-PROJECT-](https://github.com/hrvy821/LABTRACK-PROJECT-)  

---

## Project Overview

**LabTrack** is a modular RESTful backend application built with **NestJS**, **TypeORM**, and **MySQL** for managing academic laboratory facilities, stationed equipment inventory, and conflict-free laboratory appointments. It replaces manual logbooks with a relational database schema, transactional double-booking prevention, JWT authentication, bcrypt password hashing, and Role-Based Access Control (RBAC).

---

## Technology Stack

| Component | Technology |
| :--- | :--- |
| **Backend Framework** | NestJS 10 (TypeScript 5, Node.js 20+ LTS) |
| **ORM** | TypeORM 0.3 (Data Mapper / Repository & `QueryRunner` transactions) |
| **Database** | MySQL 8.x / MariaDB 11.x (InnoDB, `utf8mb4_unicode_ci`) |
| **Authentication & Security** | Passport JWT (`passport-jwt`), `bcryptjs` (10 rounds), `RolesGuard` RBAC, `ClassSerializerInterceptor` |
| **Input Validation** | `class-validator` & `class-transformer` (Global `ValidationPipe`) |
| **API Testing** | Postman Collection v2.1.0, Newman CLI, Jest (Unit + Live MySQL E2E) |
| **Version Control** | Git & GitHub |

---

## Repository Structure

```text
LABTRACK-PROJECT-/
├── database/
│   └── labtrack_schema_and_seed.sql        # MySQL DDL (5 tables) + verified seed data
├── postman/
│   ├── LabTrack.postman_collection.json    # 39 automated requests (70 assertions)
│   └── LabTrack.local.postman_environment.json
├── scripts/
│   └── verify-mysql.cjs                    # Live MySQL table & seed row verification
├── src/
│   ├── common/                             # Global exception filter, logging interceptor, RBAC guards & decorators
│   ├── config/                             # Environment & TypeORM MySQL configuration
│   ├── health/                             # GET /health MySQL readiness probe
│   └── modules/
│       ├── auth/                           # Register, Login, JWT Profile, Change Password
│       ├── users/                          # User entity, repository & idempotent admin seeding
│       ├── laboratories/                   # Laboratories CRUD + availability & bookings
│       ├── equipment/                      # Equipment CRUD + laboratory relational queries
│       └── appointments/                   # Appointments CRUD, conflict engine, summary & lifecycle
├── test/
│   ├── app.e2e-spec.ts                     # Live NestJS + TypeORM + MySQL E2E tests
│   └── jest-e2e.json
├── .env.example                            # Safe environment template (no real secrets)
├── .gitignore
├── nest-cli.json
├── package.json
├── package-lock.json
├── tsconfig.json
└── tsconfig.build.json
```

---

## Architecture & Request Flow

Every request flows cleanly through NestJS's layered architecture:

```text
Client (Postman) ──▶ Controller (DTO Validation + JWT/RBAC Guards)
                        │
                        ▼
                     Service (Business Rules, Overlap Engine, Transactions)
                        │
                        ▼
                     TypeORM Repository / QueryRunner
                        │
                        ▼
                     MySQL Database (labtrack_db — 5 normalized tables)
                        │
Client (JSON)   ◀── Controller (ClassSerializerInterceptor) ◀── Service ◀──┘
```

### Database Tables (5 Normalized Entities)
1. `users` — System accounts (`ADMIN`, `FACULTY`, `STUDENT`) with salted `bcryptjs` password hashes.
2. `laboratories` — Physical laboratory rooms (`laboratoryCode`, `capacity`, `status`).
3. `equipment` — Stationed hardware/apparatus (`assetCode`, `condition`, `availabilityStatus`, FK `laboratoryId` → `laboratories.id`).
4. `appointments` — Time-window laboratory reservations (`appointmentDate`, `startTime`, `endTime`, `status`, FKs `laboratoryId` & `userId`).
5. `appointment_equipment` — Normalized join table implementing the Many-to-Many link between `appointments` and `equipment`.

---

## REST API Summary (29 Endpoints)

All four core HTTP methods (`GET`, `POST`, `PATCH`, `DELETE`) are implemented across five controllers:

### Health Probe (1)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Server uptime and active MySQL connectivity check |

### Authentication & Security (4)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Self-register a new `STUDENT` account (bcrypt hash + JWT) |
| `POST` | `/auth/login` | Public | Authenticate credentials and issue signed Bearer JWT |
| `GET` | `/auth/me` | Bearer JWT | Retrieve authenticated user profile (without `passwordHash`) |
| `PATCH` | `/auth/change-password` | Bearer JWT | Verify current password and store new bcrypt hash |

### Laboratories Module (7)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/laboratories` | JWT (`ADMIN`) | Create a new laboratory facility |
| `GET` | `/laboratories` | Public | List laboratories with optional `status` / `search` filters |
| `GET` | `/laboratories/available` | Public | List all laboratories currently marked `AVAILABLE` |
| `GET` | `/laboratories/:id/appointments` | Bearer JWT | Retrieve all bookings assigned to a laboratory |
| `GET` | `/laboratories/:id` | Public | Retrieve laboratory details with stationed equipment |
| `PATCH` | `/laboratories/:id` | JWT (`ADMIN`) | Update laboratory attributes or operational status |
| `DELETE` | `/laboratories/:id` | JWT (`ADMIN`) | Delete a laboratory (blocked with `409` if active bookings exist) |

### Equipment Module (7)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/equipment` | Bearer JWT | Register a new equipment item and optionally assign a laboratory |
| `GET` | `/equipment` | Public | List equipment with optional `category`, `status`, `condition`, `search` |
| `GET` | `/equipment/available` | Public | List equipment with `AVAILABLE` status and `GOOD` condition |
| `GET` | `/equipment/by-laboratory/:laboratoryId` | Public | List equipment stationed in a specific laboratory |
| `GET` | `/equipment/:id` | Public | Retrieve equipment details with parent laboratory relation |
| `PATCH` | `/equipment/:id` | Bearer JWT | Update equipment details, condition, or laboratory assignment |
| `DELETE` | `/equipment/:id` | JWT (`ADMIN`) | Delete an equipment item (blocked with `409` if active reservations exist) |

### Appointments Module (10)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/appointments` | Bearer JWT | Book a laboratory + optional equipment with transactional overlap prevention (`409` on collision) |
| `GET` | `/appointments` | Public | List appointments with optional `status`, `laboratoryId`, `date` filters |
| `GET` | `/appointments/summary` | Bearer JWT | Real-time MySQL aggregate counts (labs, equipment, bookings by status) |
| `GET` | `/appointments/by-date` | Public | Filter appointments by `YYYY-MM-DD` date |
| `GET` | `/appointments/by-laboratory/:laboratoryId` | Public | List bookings scheduled for a specific laboratory |
| `GET` | `/appointments/:id` | Public | Retrieve appointment details with joined lab, user, and reserved equipment |
| `PATCH` | `/appointments/:id` | Bearer JWT | Reschedule or edit booking details with conflict re-validation |
| `PATCH` | `/appointments/:id/confirm` | Bearer JWT | Transition booking status `PENDING` → `CONFIRMED` |
| `PATCH` | `/appointments/:id/cancel` | Bearer JWT | Transition booking status → `CANCELLED` (releases schedule slot) |
| `DELETE` | `/appointments/:id` | Bearer JWT | Delete appointment and cascade-clean junction rows |

---

## Local Setup & Execution Guide

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/hrvy821/LABTRACK-PROJECT-.git
cd LABTRACK-PROJECT-
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and adjust your local MySQL settings:
```bash
cp .env.example .env
```

### 3. Import MySQL Schema & Seed Data
Ensure MySQL / MariaDB is running on `127.0.0.1:3306`, then import the SQL export via phpMyAdmin or CLI:
```bash
mysql -u root < database/labtrack_schema_and_seed.sql
npm run db:verify
```

Default seeded demonstration accounts (all hashed with `bcryptjs`, 10 rounds; demo password: `Password123!`):
- **Admin:** `admin@labtrack.edu` (`ADMIN`)
- **Faculty:** `faculty@labtrack.edu` (`FACULTY`)
- **Student:** `student@labtrack.edu` (`STUDENT`)

### 4. Start the Backend Server
```bash
# Development mode (watch)
npm run start:dev

# Or build & start production bundle
npm run build
npm run start:prod
```

Verify server & MySQL health at `http://localhost:3000/health`.

### 5. Run Verification Suites
```bash
# 1. Jest Unit Tests (5 suites, 60 tests)
npm test

# 2. Live NestJS + TypeORM + MySQL E2E Suite (4 tests)
npm run test:e2e

# 3. Full Postman Collection via Newman CLI (39 requests, 70 assertions — requires server running on :3000)
npm run test:e2e:postman
```
