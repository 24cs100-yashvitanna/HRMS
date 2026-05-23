<<<<<<< HEAD
# Futurrizon HR — Frontend (Phase 1)

A production-grade, frontend-only prototype of an enterprise HRMS UI. The project is a self-contained React application migrated to Vite and driven by local mock data and a lightweight Zustand store to simulate role-based workflows.

This README provides a complete developer onboarding: overview, features, detected tech stack, installation and run steps, environment notes, folder layout, key scripts, usage examples, and troubleshooting guidance.

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack (auto-detected)](#tech-stack-auto-detected)
- [Quick start](#quick-start)
  - [Prerequisites](#prerequisites)
  - [Install](#install)
  - [Run (development)](#run-development)
  - [Build & preview (production)](#build--preview)
- [Environment & configuration](#environment--configuration)
- [Project structure (important files)](#project-structure-important-files)
- [Demo accounts & mock data](#demo-accounts--mock-data)
- [Common scripts](#common-scripts)
- [Troubleshooting & common fixes](#troubleshooting--common-fixes)
- [Stopping the dev server](#stopping-the-dev-server)
- [Contributing & next steps](#contributing--next-steps)
- [License](#license)

---

## Overview

This repository contains the Phase 1 frontend for "Futurrizon HR" — a role-based HRMS UI implemented entirely on the client for demo and UX validation. It was migrated from Create React App + CRACO to Vite to improve developer experience and build speed.

The app includes dashboards, employee management, attendance, leave workflows, payroll views, performance modules, reports, and admin settings — all driven by `src/mock-data/`.

## Features

- Role-aware demo authentication (admin / hr / employee / manager) — client-side only
- Dashboard with KPI cards and Recharts visualizations
- Employee list, profile, and simple CRUD UI (mocked)
- Attendance, leave requests, payroll (payslip viewer), and performance demo flows
- Radix/UI primitives + custom components for enterprise-ready UI
- Tailwind CSS for utility-first styling

## Tech stack (auto-detected)

The following technologies and libraries are used in the project (detected from project files):

| Category | Libraries / Tools |
|---|---|
| Framework | React 19 |
| Bundler / Dev Server | Vite |
| Styling | Tailwind CSS |
| Routing | react-router-dom (v7) |
| State Management | Zustand |
| Forms & Validation | react-hook-form, zod |
| Charts | Recharts |
| UI Primitives | Radix UI (shadcn-style) |
| Icons | lucide-react |
| Toasts | sonner |
| Utilities | date-fns |
| Package Manager | npm |

Notes:
- Backend (FastAPI/Python) and CRA/CRACO artifacts were removed for Phase 1 — the frontend is self-contained.

## Quick start

These commands assume you will operate inside the `frontend/` folder.

### Prerequisites

- Node.js 18+ (LTS recommended)
- npm 9+ (or the version bundled with Node.js)

### Install

```bash
cd frontend
npm install
# If you encounter peer-dependency errors, re-run:
# npm install --legacy-peer-deps
```

### Run (development)

```bash
npm run dev
# or
npm start
```

Vite prints the local URL when the server is ready (default `http://localhost:3000/`). If port 3000 is occupied, Vite automatically selects the next free port (3001, 3002...).

### Build & preview (production)

```bash
npm run build
npm run preview
```

The production output is written to `frontend/dist/`.

## Environment & configuration

Phase 1 is frontend-only and does not require any env vars to run locally. If you plan to integrate a backend later, recommended env vars (Vite expects `VITE_` prefix for client exposure):

```env
VITE_API_BASE_URL=http://localhost:8000
PORT=3000          # optional: override dev server port
```

Create `.env` or `.env.local` files under `frontend/` to set these. Remember: only variables prefixed with `VITE_` are exposed to client code via `import.meta.env`.

## Project structure (important files)

Below is a focused view of the repository structure — use it to quickly find relevant code.

```
.
├─ design_guidelines.json
├─ memory/
├─ frontend/
│  ├─ index.html
│  ├─ package.json
│  ├─ vite.config.js
│  ├─ src/
│  │  ├─ main.jsx            # Vite entry (mount React)
│  │  ├─ App.jsx             # Router & route definitions
│  │  ├─ index.css           # Tailwind imports
│  │  ├─ pages/              # All page screens (Dashboard, Employees...)
│  │  ├─ layouts/            # AppLayout, AuthLayout
│  │  ├─ components/         # Shared UI components
│  │  ├─ components/ui/      # Primitive UI building blocks
│  │  ├─ store/              # Zustand stores (authStore.js)
│  │  └─ mock-data/          # Mock datasets (employees, payroll, etc.)
│  └─ public/                # Static assets
└─ test_reports/
```

Key file pointers (open these when developing):

- `frontend/src/store/authStore.js` — demo accounts and login logic
- `frontend/src/mock-data/` — sample datasets used by the UI
- `frontend/src/pages/Dashboard.jsx` — dashboard implementation
- `frontend/vite.config.js` — Vite aliases and plugin config

## Demo accounts & mock data

The app uses demo accounts stored in the client. Password for all demo accounts is `demo1234`.

| Role | Email |
|---:|:---|
| Admin | admin@futurrizon.co |
| HR | hr@futurrizon.co |
| Employee | employee@futurrizon.co |
| Manager (designation) | manager@futurrizon.co |

Accounts are defined in `frontend/src/store/authStore.js` (search for `DEMO_ACCOUNTS`).

Mock data for employees, attendance, payroll, performance and other modules live under `frontend/src/mock-data/`.

## Common scripts

The `frontend/package.json` contains the following common scripts (typical for Vite projects):

| Script | Description |
|---|---|
| `npm run dev` / `npm start` | Start Vite dev server with HMR |
| `npm run build` | Build production bundle to `dist/` |
| `npm run preview` | Preview production build locally |

Run scripts from the `frontend/` folder.

## Troubleshooting & common fixes

This section covers issues that can appear when running the project locally and how to fix them.

1. Port already in use

   - Symptom: Vite reports `Port 3000 is in use` and switches to another port.
   - Fix: Either open the new URL printed by Vite or free port 3000:

```bash
npx kill-port 3000
npm run dev
```

2. Peer dependency errors during `npm install`

   - Fix: Re-run install using legacy peer resolution:

```bash
npm install --legacy-peer-deps
```

3. `JSX syntax extension is not currently enabled` while esbuild scans deps

   - Cause: Some `.js` files contain JSX. Vite/esbuild expects `.jsx` for JSX parsing.
   - Fix: Rename source files containing JSX to `.jsx`. The project already renames core files (e.g., `App.jsx`, `index.jsx`), but check for remaining `.js` files with JSX.

4. Missing dependency errors (e.g. `Could not resolve 'react-is'` from Recharts)

   - Fix: Install the missing dependency:

```bash
npm install react-is
```

5. Tailwind CSS not applied

   - Ensure `node_modules` are installed and `src/index.css` includes the Tailwind directives:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

If a problem is not covered here, copy and share the terminal output and browser console errors for targeted help.

## Stopping the dev server

Preferred way (from terminal running the server):

- Press `Ctrl+C`.

Kill by port (when terminal is lost):

```bash
npx kill-port 3000  # or the port Vite printed (3001, 3002...)
```

Windows by PID:

```powershell
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

## Contributing & next steps

Suggestions to make this repository more production-ready:

1. Add repository metadata

   - `LICENSE` (e.g., MIT)
   - `CONTRIBUTING.md` and `CODE_OF_CONDUCT.md`

2. Developer tooling

   - Add ESLint + Prettier and `lint` / `format` scripts
   - Add `husky` pre-commit hooks

3. Clean migration tasks (optional — I can apply these):

   - Rename remaining `.js` files that contain JSX to `.jsx` and remove any temporary esbuild loader mapping in `vite.config.js`.
   - Remove any leftover backend artifacts and confirm the repo is frontend-only.
   - Add CI workflow to validate `npm run build` and `npm test` (if tests are added).

If you'd like, I can implement these tasks on a branch and prepare a tidy commit with explanations.

## License

This repository does not include a license file. Add a `LICENSE` (for example MIT) if you plan to open-source or share the project.

---

If you want me to further tailor this README (add badges, code examples from specific files, or include CI workflows), tell me which additions you prefer and I will update the file.

---

## Overview

This repository contains the Phase 1 frontend for the Futurrizon HR demo application. The app implements core HR workflows (dashboard, employees, attendance, leave, payroll, performance, reports, and settings) as client-side UI driven by mock data located in the codebase.

Phase 1 goals:

- Provide a fully interactive frontend experience without a backend dependency.
- Keep the original UI and domain logic wherever possible while modernizing the build toolchain to Vite.
- Provide clear run/build instructions so any developer can get the app running locally.

## Features

- Role-aware authentication (frontend-only demo)
- Dashboard with KPI cards and charts
- Employee listing & profile pages
- Attendance and leave management views (demo flows)
- Payroll overview and payslip viewer
- Performance, reports, and admin settings (demo)
- Performance reviews and leaderboards
- Admin settings, departments, designations, and policies

## Tech stack

The project uses the following technologies (detected from the codebase):

| Area | Technology |
|---|---|
| Framework | React 19 |
| Bundler / Dev | Vite |
| CSS | Tailwind CSS |
| Routing | react-router-dom (v7) |
| State | Zustand |
| Forms & Validation | react-hook-form, zod |
| Charts | Recharts |
| UI Primitives | Radix UI, shadcn-style components |
| Icons | lucide-react |
| Toasts | sonner |
| Lint / Format | (not included by default) |

Key files (quick links):

- Vite config: [frontend/vite.config.js](frontend/vite.config.js#L1)
- Frontend package.json: [frontend/package.json](frontend/package.json#L1)
- Vite entry: [frontend/src/main.jsx](frontend/src/main.jsx#L1)
- App router: [frontend/src/App.jsx](frontend/src/App.jsx#L1)
- Demo auth store: [frontend/src/store/authStore.js](frontend/src/store/authStore.js#L1)
- Mock data index: [frontend/src/mock-data/index.js](frontend/src/mock-data/index.js#L1)

## Getting started

These steps assume you will work from the `frontend/` folder.

### Prerequisites

- Node.js 18+ (LTS recommended)
- npm (bundled with Node) or yarn
- Recommended: 8+ GB free disk and a modern browser (Chrome, Edge, Firefox)

### Install

Open a terminal and run:

```bash
cd frontend
npm install
# If you encounter peer dependency errors, run:
# npm install --legacy-peer-deps
```

### Run (development)

```bash
npm run dev
# or (alias)
npm start
```

Vite will print the local development URL (e.g. `http://localhost:3000/`). If port 3000 is busy, Vite will pick the next available port (3001, 3002...).

### Build & preview (production)

```bash
npm run build
npm run preview
```

The production build is output to `frontend/dist/`.

## Project structure

High-level layout (important files and folders):

```
.
├─ design_guidelines.json
├─ memory/
├─ frontend/
│  ├─ index.html
│  ├─ package.json
│  ├─ vite.config.js
│  ├─ src/
│  │  ├─ main.jsx
│  │  ├─ App.jsx
│  │  ├─ index.css
│  │  ├─ pages/
│  │  ├─ layouts/
│  │  ├─ components/
│  │  ├─ store/
│  │  │  └─ authStore.js
│  │  └─ mock-data/
│  └─ public/ (static assets)
└─ test_reports/
```

Key locations (in-repo links):

- App entry: [frontend/src/main.jsx](frontend/src/main.jsx#L1)
- Router & routes: [frontend/src/App.jsx](frontend/src/App.jsx#L1)
- Demo accounts & login flow: [frontend/src/store/authStore.js](frontend/src/store/authStore.js#L1)
- Mock data: [frontend/src/mock-data/index.js](frontend/src/mock-data/index.js#L1)
- Vite configuration: [frontend/vite.config.js](frontend/vite.config.js#L1)

## Demo accounts & mock data

The app uses baked-in demo accounts (no backend). All demo accounts use the same password.

| Role | Email |
|---:|:---|
| Admin | admin@futurrizon.co |
| HR | hr@futurrizon.co |
| Employee | employee@futurrizon.co |
| Manager (designation) | manager@futurrizon.co |

Password for all demo accounts: `demo1234`

Accounts are defined in: [frontend/src/store/authStore.js](frontend/src/store/authStore.js#L1).

Mock datasets (employees, attendance, payroll, performance, policies) live under: [frontend/src/mock-data/](frontend/src/mock-data/index.js#L1).

## Environment & configuration

This Phase 1 project is frontend-only and does not require environment variables to run locally. If you later integrate a backend, common env variables you may add:

- `API_BASE_URL` — backend base URL (e.g. `http://localhost:8000`)
- `PORT` — preferred dev server port (Vite respects `process.env.PORT`)

Add environment variables by creating a `.env` file in `frontend/` (Vite uses `import.meta.env` for runtime variables). Example:

```
VITE_API_BASE_URL=http://localhost:8000

# Note: Vite exposes variables that begin with VITE_ to the client.
```

## Troubleshooting

Common issues and solutions observed in this workspace:

1. Port already in use

   - Symptoms: Vite reports `Port 3000 is in use, trying another one...` and chooses 3001.
   - Fix: Either open the printed URL or free the port:

```bash
npx kill-port 3000
# then restart
npm run dev
```

2. Peer dependency errors during `npm install`

   - Fix: Re-run with legacy peer deps:

```bash
npm install --legacy-peer-deps
```

3. `JSX syntax extension is not currently enabled` from esbuild

   - Cause: Some source files using JSX are named `.js` and esbuild didn't parse them as JSX.
   - Fix: Rename JSX-containing files to `.jsx` (this repo already renames main files; check for remaining `.js` files with JSX) or add temporary loader mapping in `vite.config.js`.

4. Missing dependency errors (e.g. `react-is` required by Recharts)

   - Fix: Install the missing package:

```bash
npm install react-is
```

5. Tailwind styles not applied

   - Ensure `node_modules` are installed and `src/index.css` includes Tailwind directives (`@tailwind base; @tailwind components; @tailwind utilities;`). Restart the dev server after installing.

If you encounter other errors, copy the terminal or browser console output and open an issue or ask for assistance.

## How to stop the dev server

- In the terminal where `npm run dev` is running: press `Ctrl+C`.
- If the terminal is unavailable, kill by port:

```bash
npx kill-port 3000  # replace with actual port Vite printed (3001, 3002...)
```

Or by PID on Windows:

```powershell
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

## Contributing & next steps

Recommended small follow-ups to make this repository production-ready:

1. Repository hygiene

   - Add `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, and a `LICENSE` (e.g., MIT).
   - Add `lint` and `format` scripts (`eslint`, `prettier`) and a `husky` pre-commit hook.

2. Clean migration tasks (I can do these)

   - Rename any remaining `.js` files containing JSX to `.jsx` and remove esbuild loader mapping from `vite.config.js`.
   - Remove any leftover backend artifacts (if any remain) and confirm the repo is frontend-only.
   - Create a `Makefile` or `scripts` section for common tasks (bootstrap, dev, build, preview).

3. CI and packaging

   - Add a simple GitHub Actions workflow for linting and build verification.
   - Optionally add a `Dockerfile` for previewing the production build.

If you want, I can apply these changes in a branch and prepare a tidy migration commit. Tell me which tasks to do next.

---

_Generated and updated to reflect the current frontend-only Phase 1 state. For specific file locations referenced above, see the linked files in the repository._

---

Project summary
---------------

Phase 1 is frontend-only. The UI implements many HRMS flows (Dashboard, Employees, Attendance, Leave, Payroll, Performance, Reports, Settings) using mock data from `src/mock-data/` and demo users in the client store.

Important constraints for Phase 1:
- No backend required or used — all data comes from local mock files.
- Authentication is simulated in the client for role-based views.

Quick start (local development)
-------------------------------

Open a terminal at the project root and run the commands in the `frontend` folder.

Windows PowerShell example:

```powershell
Set-Location c:\24CS101\futurrizonhrms\frontend
npm install
# If you encounter peer-dependency errors, re-run with:
# npm install --legacy-peer-deps
npm run dev
```

Notes:
- The `start` script in `package.json` is an alias for Vite in this project; use `npm run dev` or `npm start`.
- Vite prints the local URL at start (default `http://localhost:3000/`). If port 3000 is occupied, Vite will pick the next free port (3001, 3002, ...). Open the URL shown in the terminal.

Scripts
-------

- `npm run dev` (or `npm start`) — start Vite dev server with HMR
- `npm run build` — produce a production build into `dist/`
- `npm run preview` — locally preview the production build

Project layout (high level)
---------------------------

- `frontend/` — the main Vite project folder you will work in
   - `index.html` — Vite root HTML
   - `vite.config.js` — Vite configuration (alias `@` → `src`, plugin-react)
   - `package.json` — scripts and dependency declarations
   - `src/main.jsx` — app bootstrap (mounts React)
   - `src/App.jsx` — application router and route definitions
   - `src/index.css`, `src/App.css` — Tailwind and global CSS
   - `src/pages/` — page components (Dashboard, Employees, Attendance, etc.)
   - `src/layouts/` — `AppLayout`, `AuthLayout`
   - `src/components/` — UI components and `components/ui/` primitives
   - `src/store/` — Zustand stores (including `authStore.js`)
   - `src/mock-data/` — local JSON/JS data used by the UI

Other top-level files:
- `design_guidelines.json` — design tokens and guidelines
- `memory/` — PRD, testing notes, credentials (human-readable)
- `test_reports/` — saved test outputs

Demo credentials (built into the frontend)
---------------------------------------

All demo accounts use the same password: `demo1234`

Available demo users (Login page accepts these emails):
- Admin: `admin@futurrizon.co` — admin role
- HR: `hr@futurrizon.co` — HR role
- Employee: `employee@futurrizon.co` — standard employee
- Manager (designation grants manager features): `manager@futurrizon.co`

The demo accounts and the `login()` helper live in: `frontend/src/store/authStore.js`.

Migration notes (what changed)
-----------------------------

- Tooling: migrated from Create React App + CRACO to Vite (`frontend/vite.config.js`, `src/main.jsx`).
- File renames: key JSX files were renamed from `.js` to `.jsx` (for example, `App.js` → `App.jsx`, `index.js` → `index.jsx`) so Vite/esbuild can parse JSX reliably.
- Backend removal: previous backend artifacts (FastAPI + Python requirements) were removed for Phase 1. The frontend now runs without any Python or database dependency.
- Dependency fixes: added or adjusted a few dependencies (for example `react-is`) to satisfy libraries like Recharts.

Troubleshooting & common fixes
-----------------------------

- Port in use: Vite will auto-select another port. To force port 3000 in PowerShell:

```powershell
$env:PORT=3000; npm run dev
```

- Peer dependency errors: if `npm install` fails due to peer conflicts, run:

```powershell
npm install --legacy-peer-deps
```

- Missing module (e.g., Recharts errors mentioning `react-is`): install the missing package:

```powershell
npm install react-is
```

- JSX parse errors: make sure files that contain JSX use the `.jsx` extension. If you still see "JSX syntax extension is not currently enabled", search for `.js` files containing JSX and rename them.

- Stale CRA HTML: ensure there is a Vite-style `index.html` in `frontend/` and that there is no old CRA `public/index.html` being served accidentally.

If you hit an error not listed here, copy the terminal output or browser console message and open an issue or ask for help.

How to stop the dev server
--------------------------

- In the terminal running the server: press `Ctrl+C`.
- Kill by port (if terminal lost):

Windows PowerShell:

```powershell
npx kill-port 3000  # replace 3000 with the actual port (3001, 3002...) printed by Vite
```

Or by PID (PowerShell):

```powershell
# find process listening on port 3000
netstat -ano | findstr :3000
# then
Stop-Process -Id <PID> -Force
```

Notes about audits and vulnerabilities
-------------------------------------

After `npm install` you may see `npm audit` warnings. These are typical for many front-end projects using older dependency trees. You can run `npm audit fix` to address non-breaking issues, or `npm audit fix --force` to attempt to fix all (may introduce breaking changes). Review changes before applying `--force`.

Next steps & suggestions
------------------------

- If you want a fully cleaned Phase 1 branch I can:
   1. Rename any remaining `.js` files that contain JSX to `.jsx`.
   2. Remove temporary esbuild loader mappings from `vite.config.js`.
   3. Add `CONTRIBUTING.md` and a short `Makefile` or `scripts` section in `package.json` for common dev tasks.

Contact / help
---------------

If you want me to apply any of the suggested cleanups or to produce a one-click shell script to bootstrap the frontend, tell me which task to perform and I will update the repo.

---

This README was generated/updated to reflect the current frontend-only Phase 1 state and tested local run steps (Vite).
=======
# HRMS-system
>>>>>>> 9c2f06e3ac988bb4ce9e519ee3a773c4187a48fd
