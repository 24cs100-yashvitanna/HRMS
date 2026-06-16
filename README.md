# Futurrizon HRMS

A full-stack Human Resource Management System for managing employees, attendance, leave, payroll, performance reviews, reports, announcements, onboarding, offboarding, policies, departments, designations, and system settings.

The project is organized as a Node.js/Express API backend with Prisma and PostgreSQL, plus a React/Vite frontend that consumes the backend through REST APIs.

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Installation](#installation)
- [Database Setup](#database-setup)
- [Running Locally](#running-locally)
- [Available Scripts](#available-scripts)
- [Demo Accounts](#demo-accounts)
- [API Modules](#api-modules)
- [Build and Deployment](#build-and-deployment)
- [Troubleshooting](#troubleshooting)
- [License](#license)

## Features

- Secure authentication with JWT-based API access
- Role-aware employee and HR workflows
- Employee records, departments, designations, and reporting hierarchy
- Attendance tracking with check-in/check-out and daily status
- Leave request, approval, and history management
- Payroll profiles, payroll runs, payslips, deductions, and net pay
- Performance review cycles, parameters, ratings, and feedback
- Reports and dashboard summaries
- Announcements, activity tracking, onboarding, offboarding, and policy documents
- Centralized settings and health-check endpoints
- Responsive React frontend with reusable UI components

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, Vite, React Router |
| UI | Tailwind CSS, Radix UI, lucide-react |
| State and Forms | Zustand, react-hook-form, Zod |
| Charts | Recharts |
| HTTP Client | Axios |
| Backend | Node.js, Express |
| Database ORM | Prisma |
| Database | PostgreSQL |
| Authentication | JWT, bcrypt |
| Uploads and Files | Multer |
| Security and Logging | Helmet, CORS, Morgan |

## Project Structure

```text
.
|-- backend/
|   |-- prisma/
|   |   |-- schema.prisma
|   |   `-- seed.js
|   |-- src/
|   |   |-- config/
|   |   |-- controllers/
|   |   |-- database/
|   |   |-- middleware/
|   |   |-- routes/
|   |   |-- services/
|   |   |-- utils/
|   |   |-- app.js
|   |   `-- server.js
|   |-- .env.example
|   `-- package.json
|-- frontend/
|   |-- public/
|   |-- src/
|   |   |-- components/
|   |   |-- layouts/
|   |   |-- pages/
|   |   |-- services/
|   |   |-- store/
|   |   |-- utils/
|   |   |-- App.jsx
|   |   `-- main.jsx
|   |-- .env.example
|   |-- package.json
|   `-- vite.config.mjs
|-- analysis/
|-- tests/
|-- test_reports/
`-- README.md
```

## Prerequisites

- Node.js 18 or newer
- npm 9 or newer
- PostgreSQL
- A modern browser such as Chrome, Edge, or Firefox

## Environment Setup

Create environment files from the examples before running the application.

Backend: `backend/.env`

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
CLIENT_URLS=http://localhost:5173,http://127.0.0.1:5173
DATABASE_URL="postgresql://hrms_user:hrms123@localhost:5432/hrms_db?schema=public"
JWT_SECRET=change_this_jwt_secret
JWT_ISSUER=futurrizon-hrms
JWT_AUDIENCE=futurrizon-hrms-web
JWT_EXPIRES_IN=8h
RESET_TOKEN_MINUTES=30
INVITE_TOKEN_HOURS=72
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_MINUTES=15
LOG_LEVEL=info
POLICY_STORAGE_ROOT=
MAIL_PROVIDER=console
MAIL_FROM="HRMS <no-reply@example.com>"
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASSWORD=
```

Frontend: `frontend/.env`

```env
VITE_API_BASE_URL=http://localhost:5000/api
WDS_SOCKET_PORT=443
ENABLE_HEALTH_CHECK=false
```

Use a strong `JWT_SECRET` outside local development. `CLIENT_URL` is used for password setup and forgot-password links, so set it to the deployed frontend URL in production. Use `MAIL_PROVIDER=console` only for local development; production email delivery requires `MAIL_PROVIDER=smtp` plus the `SMTP_*` settings above. Do not commit real production secrets.

## Installation

Install backend dependencies:

```bash
cd backend
npm install
```

Install frontend dependencies:

```bash
cd frontend
npm install
```

If npm reports peer dependency conflicts, rerun the affected install with:

```bash
npm install --legacy-peer-deps
```

## Database Setup

1. Create a PostgreSQL database that matches `DATABASE_URL`.
2. Run Prisma migrations from the backend folder:

```bash
cd backend
npx prisma migrate deploy
```

For local development, you can use Prisma's development migration command:

```bash
npx prisma migrate dev
```

Seed demo data:

```bash
npm run seed
```

Generate the Prisma client if needed:

```bash
npx prisma generate
```

## Running Locally

Start the backend API:

```bash
cd backend
npm run dev
```

The API runs on `http://localhost:5000` by default.

Start the frontend in a second terminal:

```bash
cd frontend
npm run dev
```

Vite prints the frontend URL in the terminal. The usual local URL is `http://localhost:5173`.

## Available Scripts

Backend scripts:

| Command | Description |
| --- | --- |
| `npm start` | Start the backend with Node |
| `npm run dev` | Start the backend with Nodemon |
| `npm run seed` | Seed the database with demo data |

Frontend scripts:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm start` | Alias for the Vite development server |
| `npm run build` | Build the production frontend into `dist/` |
| `npm run preview` | Preview the production build locally |

## Demo Accounts

After seeding the database, the following demo accounts are available:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@futurrizon.co` | `demo1234` |
| HR | `hr@futurrizon.co` | `demo1234` |
| Manager | `manager@futurrizon.co` | `demo1234` |
| Employee | `employee@futurrizon.co` | `demo1234` |

Demo data is defined in `backend/prisma/seed.js`.

## API Modules

The backend exposes REST APIs under the `/api` prefix.

| Module | Base Path |
| --- | --- |
| Authentication | `/api/auth` |
| Employees | `/api/employees` |
| Attendance | `/api/attendance` |
| Leaves | `/api/leaves` |
| Departments | `/api/departments` |
| Designations | `/api/designations` |
| Dashboard | `/api/dashboard` |
| Payroll | `/api/payroll` |
| Performance | `/api/performance` |
| Reports | `/api/reports` |
| Announcements | `/api/announcements` |
| Policies | `/api/policies` |
| Onboarding | `/api/onboarding` |
| Lifecycle | `/api/lifecycle` |
| Activity | `/api/activity` |
| Settings | `/api/settings` |
| Health | `/api/health` |

## Build and Deployment

Build the frontend:

```bash
cd frontend
npm run build
```

Start the backend in production mode:

```bash
cd backend
npm start
```

Deployment checklist:

- Set production `DATABASE_URL`.
- Set a strong production `JWT_SECRET`.
- Set `NODE_ENV=production`.
- Configure `CLIENT_URLS` with the deployed frontend origins.
- Run Prisma migrations before starting the backend.
- Serve `frontend/dist/` through a static host or web server.
- Configure file storage for policy and document uploads if required.

## Troubleshooting

Port already in use:

```powershell
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

Database connection errors:

- Confirm PostgreSQL is running.
- Confirm `DATABASE_URL` uses the correct host, port, username, password, and database name.
- Run `npx prisma generate` after dependency installation or schema changes.

CORS errors:

- Add the frontend origin to `CLIENT_URLS` in `backend/.env`.
- Restart the backend after editing environment variables.

Frontend cannot reach API:

- Confirm the backend is running.
- Confirm `frontend/.env` contains `VITE_API_BASE_URL=http://localhost:5000/api`.
- Restart the Vite dev server after editing `.env`.

## License

This project currently uses the backend package license value `ISC`. Add a root `LICENSE` file before distributing or open-sourcing the project.
