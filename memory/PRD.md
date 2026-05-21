# Northwind HR — Enterprise HRMS (Frontend UI Only)

## Original Problem Statement
Build a COMPLETE PROFESSIONAL HRMS Web Application — STRICTLY FRONTEND UI ONLY.
No backend, no database, no APIs, no external services. Only local static / dummy data.

**Tech stack (locked)**: React (CRA), Tailwind CSS, Radix UI (shadcn), React Router, React Hook Form, Zod, Zustand, Recharts, Lucide React, Sonner.

**Theme**: Light theme only, premium enterprise SaaS.

## User Decisions
- Build tool: existing Create React App setup (not Vite)
- Visual identity: "Northwind HR" — Organic & Earthy archetype (deep olive #3a5742 + warm alabaster + terracotta accent), Outfit (headings) + Manrope (body)
- Login: purely visual — validate locally → toast → redirect to /dashboard
- Demo data: rich (47 employees, multi-month attendance/payroll/leave history)
- Responsive: desktop/tablet first, light mobile responsiveness

## Architecture
- React Router v7 with `<PrivateRoute>` guard backed by Zustand `authStore` (persisted in `localStorage` key `nw-auth`)
- All data lives in `src/mock-data/` (employees, attendance, leave, payroll, recruitment, performance, misc)
- Single AppLayout (collapsible Sidebar + sticky Topbar with breadcrumbs/search/notifications/user menu) wraps all authenticated pages
- AuthLayout provides split-screen brand panel + form for /login, /forgot-password, /reset-password
- Recharts for all visualizations (area, line, bar, pie, radar) with chart color tokens matching design system

## Implemented (Feb 21, 2026)
- ✅ Auth UI: Login, Forgot password, Reset password (with strength meter)
- ✅ Dashboard: 4 KPI cards, attendance trend, headcount pie, hiring funnel, payroll trend, birthdays, activity feed, today snapshot
- ✅ Employees: list (table + grid + filters + pagination), profile (4-tab), Add Employee form (RHF + Zod)
- ✅ Attendance: KPIs, Today table with check-in/out, 30-day heatmap calendar, 6-month analytics, late + overtime panels
- ✅ Leave: 5 balance cards, request dialog, requests table, approvals queue, team calendar, analytics
- ✅ Payroll: 4 KPIs, payroll register, salary structure, analytics, premium printable Payslip detail page
- ✅ Recruitment: KPIs + 5-stage kanban pipeline, job cards, interviews list, funnel chart
- ✅ Performance: KPIs, radar chart, leaderboard, goals tracker, review form, cycle progress
- ✅ Reports: 4 cross-functional charts, 6 saved-report tiles
- ✅ Settings: 5 tabs (Company, Departments, Roles, Notifications, Profile)

## What's NOT Built (Out of Scope by Design)
- Backend, API, database (frontend-only requirement)
- Real authentication / persistence beyond localStorage
- File upload (placeholder buttons only)
- Real export — buttons show toasts only

## P1 Backlog (Future Phases)
- Drag-and-drop on recruitment pipeline
- Bulk operations on employees table (multi-select)
- Real `react-day-picker` calendar for attendance & leave (currently grid heatmap)
- Theme tokens for additional brand presets
- Per-department drilldown reports

## Test Credentials
See `/app/memory/test_credentials.md`. Any valid email + 6+ char password works.
Default: `maya.okonkwo@northwind.co` / `demo1234`.

## Test Status
- testing_agent_v3 iteration_1: 100% of declared features pass, 0 bugs
- All 10 routes load, all 5 tab containers work, all CRUD-style flows show success toasts
