import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import AppLayout from "@/layouts/AppLayout";
import GuestOnlyAuthLayout, { PublicAuthLayout } from "@/layouts/AuthLayout";
import { Toaster } from "@/components/ui/sonner";
import { useAuthStore } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { canAccessTeamTools } from "@/utils/hierarchy";

const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Login = lazy(() => import("@/pages/auth/Login"));
const ForgotPassword = lazy(() => import("@/pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/auth/ResetPassword"));
const EmployeesList = lazy(() => import("@/pages/employees/EmployeesList"));
const AddEmployee = lazy(() => import("@/pages/employees/AddEmployee"));
const EmployeeProfile = lazy(() => import("@/pages/employees/EmployeeProfile"));
const Attendance = lazy(() => import("@/pages/attendance/Attendance"));
const Leave = lazy(() => import("@/pages/leave/Leave"));
const Payroll = lazy(() => import("@/pages/payroll/Payroll"));
const Payslip = lazy(() => import("@/pages/payroll/Payslip"));
const Performance = lazy(() => import("@/pages/performance/Performance"));
const Reports = lazy(() => import("@/pages/reports/Reports"));
const Settings = lazy(() => import("@/pages/settings/Settings"));
const Policies = lazy(() => import("@/pages/workplace/Policies"));
const Announcements = lazy(() => import("@/pages/workplace/Announcements"));
const Onboarding = lazy(() => import("@/pages/workplace/Onboarding"));
const Offboarding = lazy(() => import("@/pages/workplace/Offboarding"));
const Departments = lazy(() => import("@/pages/admin/Departments"));
const Designations = lazy(() => import("@/pages/admin/Designations"));
const MyProfile = lazy(() => import("@/pages/employee/MyProfile"));
const Team = lazy(() => import("@/pages/manager/Team"));
const Meetings = lazy(() => import("@/pages/meetings/Meetings"));
const MeetingForm = lazy(() => import("@/pages/meetings/MeetingForm"));
const MeetingDetails = lazy(() => import("@/pages/meetings/MeetingDetails"));

function RouteFallback() {
	return (
		<div className="min-h-screen bg-background flex items-center justify-center text-sm text-muted-foreground">
			<div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
				<div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
			</div>
		</div>
	);
}

function RequireAuth() {
	const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
	const isAuthLoading = useAuthStore((state) => state.isAuthLoading);
	const hasRestoredSession = useAuthStore((state) => state.hasRestoredSession);

	if (isAuthLoading || !hasRestoredSession) return <RouteFallback />;
	if (!isAuthenticated) return <Navigate to="/login" replace />;
	return <AppLayout />;
}

function RoleRoute({ allow = [], children }) {
	const user = useAuthStore((state) => state.user);
	const isAuthLoading = useAuthStore((state) => state.isAuthLoading);
	const hasRestoredSession = useAuthStore((state) => state.hasRestoredSession);
	const role = user?.role;
	const permitted = allow.includes(role);

	if (isAuthLoading || !hasRestoredSession) return <RouteFallback />;
	if (!user) return <Navigate to="/login" replace />;
	if (!permitted) return <Navigate to="/dashboard" replace />;
	return children;
}

function TeamRoute({ children }) {
	const user = useAuthStore((state) => state.user);
	const isAuthLoading = useAuthStore((state) => state.isAuthLoading);
	const hasRestoredSession = useAuthStore((state) => state.hasRestoredSession);
	const employees = usePeopleStore((state) => state.employees);
	const permitted = canAccessTeamTools(user, employees);

	if (isAuthLoading || !hasRestoredSession) return <RouteFallback />;
	if (!user) return <Navigate to="/login" replace />;
	if (!permitted) return <Navigate to="/dashboard" replace />;
	return children;
}

function PerformanceRoute({ children }) {
	const user = useAuthStore((state) => state.user);
	const isAuthLoading = useAuthStore((state) => state.isAuthLoading);
	const hasRestoredSession = useAuthStore((state) => state.hasRestoredSession);
	const employees = usePeopleStore((state) => state.employees);
	const role = user?.role;
	const permitted = role === "admin" || role === "hr" || role === "employee" || canAccessTeamTools(user, employees);

	if (isAuthLoading || !hasRestoredSession) return <RouteFallback />;
	if (!user) return <Navigate to="/login" replace />;
	if (!permitted) return <Navigate to="/dashboard" replace />;
	return children;
}

export default function App() {
	const restoreSession = useAuthStore((state) => state.restoreSession);

	useEffect(() => {
		restoreSession();
	}, [restoreSession]);

	return (
		<BrowserRouter>
			<Suspense fallback={<RouteFallback />}>
				<Routes>
					<Route element={<GuestOnlyAuthLayout />}>
						<Route path="/login" element={<Login />} />
						<Route path="/forgot-password" element={<ForgotPassword />} />
					</Route>

					<Route element={<PublicAuthLayout />}>
						<Route path="/reset-password" element={<ResetPassword />} />
					</Route>

					<Route element={<RequireAuth />}>
						<Route path="/" element={<Navigate to="/dashboard" replace />} />
						<Route path="/dashboard" element={<Dashboard />} />
						<Route path="/employees" element={<RoleRoute allow={["admin", "hr"]}><EmployeesList /></RoleRoute>} />
						<Route path="/employees/new" element={<RoleRoute allow={["admin", "hr"]}><AddEmployee /></RoleRoute>} />
						<Route path="/employees/:id" element={<RoleRoute allow={["admin", "hr", "employee"]}><EmployeeProfile /></RoleRoute>} />
						<Route path="/attendance" element={<Attendance />} />
						<Route path="/leave" element={<Leave />} />
						<Route path="/payroll" element={<RoleRoute allow={["hr", "employee"]}><Payroll /></RoleRoute>} />
						<Route path="/payroll/:id" element={<RoleRoute allow={["hr", "employee"]}><Payslip /></RoleRoute>} />
						<Route path="/performance" element={<PerformanceRoute><Performance /></PerformanceRoute>} />
						<Route path="/reports" element={<Reports />} />
						<Route path="/settings" element={<RoleRoute allow={["admin", "hr"]}><Settings /></RoleRoute>} />
						<Route path="/policies" element={<Policies />} />
						<Route path="/announcements" element={<Announcements />} />
						<Route path="/onboarding" element={<Onboarding />} />
						<Route path="/offboarding" element={<Offboarding />} />
						<Route path="/departments" element={<RoleRoute allow={["admin"]}><Departments /></RoleRoute>} />
						<Route path="/designations" element={<RoleRoute allow={["admin"]}><Designations /></RoleRoute>} />
						<Route path="/my-profile" element={<MyProfile />} />
						<Route path="/team" element={<TeamRoute><Team /></TeamRoute>} />
						<Route path="/meetings" element={<Meetings />} />
						<Route path="/meetings/new" element={<MeetingForm />} />
						<Route path="/meetings/:id" element={<MeetingDetails />} />
						<Route path="/meetings/:id/edit" element={<MeetingForm />} />
					</Route>

					<Route path="*" element={<Navigate to="/dashboard" replace />} />
				</Routes>
			</Suspense>
			<Toaster position="top-right" richColors closeButton />
		</BrowserRouter>
	);
}
