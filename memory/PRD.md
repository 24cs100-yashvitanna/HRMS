# Northwind HR — Enterprise HRMS (Frontend UI Only)

## Original Problem Statement
Build a COMPLETE PROFESSIONAL HRMS Web Application — STRICTLY FRONTEND UI ONLY.
No backend, no database, no APIs, no external services. Only local static / dummy data.

**Tech stack (locked)**: React (CRA), Tailwind CSS, Radix UI (shadcn), React Router, React Hook Form, Zod, Zustand, Recharts, Lucide React, Sonner.

**Theme**: Light theme only, premium enterprise SaaS.

## Iteration History
### Iteration 1 (Feb 21, 2026) — MVP
Built the complete single-role demo with all 10 modules.

### Iteration 2 (Feb 21, 2026) — Role-based login + new modules
Added Admin / HR / Employee role-based access control.

## User Decisions
- Build tool: existing Create React App
- Visual identity: "Northwind HR" — deep olive + warm alabaster + terracotta accent, Outfit/Manrope typography
- Login: 3 role tabs (Admin/HR/Employee), purely visual auth
- Manager designation: 4th demo account (Employee role + manager designation → "My Team" tab)
- Existing design language reused for all new modules

## Architecture
- React Router v7
- `PrivateRoute` (auth guard) + `RoleRoute` (role guard)
- Zustand `authStore` with `DEMO_ACCOUNTS` (admin/hr/employee/manager) + `isManager()` helper
- Persisted in `localStorage` key `nw-auth`
- Sidebar nav built dynamically per role via `buildNav(user)` function
- Role-aware page components: Dashboard, Attendance, Leave, Payroll branch UI based on `user.role`

## Implemented Features

### Iteration 1 (still active)
- ✅ Auth UI: Login, Forgot password, Reset password
- ✅ Dashboard (admin/hr): KPIs, 4 charts, birthdays, activity, today snapshot
- ✅ Employees (admin/hr): list/grid/profile/add
- ✅ Attendance: KPIs, today table, 30-day heatmap, analytics
- ✅ Leave: balance, request dialog, requests, approvals, calendar, analytics
- ✅ Payroll: register, salary structure, analytics, printable Payslip
- ✅ Recruitment (admin/hr): kanban pipeline, jobs, interviews, funnel
- ✅ Performance (admin/hr): radar, leaderboard, goals, reviews, cycle
- ✅ Reports (admin/hr): 4 charts, 6 saved reports
- ✅ Settings (admin only): 5 tabs

### Iteration 2 — Role-based + new modules
- ✅ Login page with 3 role tabs (auto-pre-fills credentials) + manager checkbox
- ✅ Sidebar role-filtered nav with ADMIN/HR/EMPLOYEE/MANAGER badge
- ✅ Departments (admin): CRUD with dialogs
- ✅ Designations (admin): CRUD with manager-role flag
- ✅ Policies (all roles): grid of policy cards, upload (admin/hr)
- ✅ Announcements (all roles): pinned + notice board + all-list, post dialog (admin/hr)
- ✅ Onboarding: admin view (new-hires table) + employee view (checklist)
- ✅ My Profile (employee): 4 tabs — personal, employment, bank, documents
- ✅ My Team (manager): team table, attendance, leave approvals with comment dialog
- ✅ Employee Dashboard: personal KPIs, hours chart, leave balance, latest payslip
- ✅ Role-aware Attendance, Leave, Payroll (employee sees own data only)
- ✅ Topbar "Add Employee" hidden for employee role
- ✅ Role guards prevent unauthorized navigation (e.g., employee → /employees redirects)

## Demo Credentials (`/app/memory/test_credentials.md`)
- Admin: `admin@northwind.co` / `demo1234`
- HR: `hr@northwind.co` / `demo1234`
- Employee: `employee@northwind.co` / `demo1234`
- Manager (Employee + Manager designation): Employee tab + check manager-toggle → `manager@northwind.co` / `demo1234`

## Test Status
- Iteration 1: 100% pass (single role)
- Iteration 2: 79/79 pass after 1 import bug fixed by tester (was missing `useAuthStore` import in Leave.jsx — fixed)
- Cosmetic Badge-in-`<p>` hydration warning in EmployeeDashboard — fixed

## P1 Backlog
- Drag-and-drop on recruitment pipeline
- Bulk multi-select on employees table
- Real `react-day-picker` calendars for attendance/leave
- Per-department drilldown reports
- Real export (currently toasts only)
- HR final approval workflow chain UI (Manager → HR)
- Document upload with preview thumbnails
- Brand presets in Settings → Company (live theme switcher)
