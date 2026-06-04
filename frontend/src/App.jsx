import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import AppLayout from "@/layouts/AppLayout";
import AuthLayout from "@/layouts/AuthLayout";
import { useAuthStore, isManager } from "@/store/authStore";
import { usePeopleStore } from "@/store/peopleStore";
import { canAccessTeamTools } from "@/utils/hierarchy";

import Dashboard from "@/pages/Dashboard";
import Login from "@/pages/auth/Login";
import ForgotPassword from "@/pages/auth/ForgotPassword";
import ResetPassword from "@/pages/auth/ResetPassword";
import EmployeesList from "@/pages/employees/EmployeesList";
import AddEmployee from "@/pages/employees/AddEmployee";
import EmployeeProfile from "@/pages/employees/EmployeeProfile";
import Attendance from "@/pages/attendance/Attendance";
import Leave from "@/pages/leave/Leave";
import Payroll from "@/pages/payroll/Payroll";
import Payslip from "@/pages/payroll/Payslip";
import Performance from "@/pages/performance/Performance";
import Reports from "@/pages/reports/Reports";
import Settings from "@/pages/settings/Settings";
import Policies from "@/pages/workplace/Policies";
import Announcements from "@/pages/workplace/Announcements";
import Onboarding from "@/pages/workplace/Onboarding";
import Offboarding from "@/pages/workplace/Offboarding";
import Departments from "@/pages/admin/Departments";
import Designations from "@/pages/admin/Designations";
import MyProfile from "@/pages/employee/MyProfile";
import Team from "@/pages/manager/Team";

function RequireAuth() {
	const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
	const isAuthLoading = useAuthStore((state) => state.isAuthLoading);

	if (isAuthLoading) return null;
	if (!isAuthenticated) return <Navigate to="/login" replace />;
	return <AppLayout />;
}

function RoleRoute({ allow = [], allowManager = false, children }) {
	const user = useAuthStore((state) => state.user);
	const role = user?.role;
	const permitted = allow.includes(role) || (allowManager && isManager(user));

	if (!user) return <Navigate to="/login" replace />;
	if (!permitted) return <Navigate to="/dashboard" replace />;
	return children;
}

function TeamRoute({ children }) {
	const user = useAuthStore((state) => state.user);
	const employees = usePeopleStore((state) => state.employees);
	const permitted = canAccessTeamTools(user, employees);

	if (!user) return <Navigate to="/login" replace />;
	if (!permitted) return <Navigate to="/dashboard" replace />;
	return children;
}

function PerformanceRoute({ children }) {
	const user = useAuthStore((state) => state.user);
	const employees = usePeopleStore((state) => state.employees);
	const role = user?.role;
	const permitted = role === "admin" || role === "hr" || role === "employee" || canAccessTeamTools(user, employees);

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
			<Routes>
				<Route element={<AuthLayout />}>
					<Route path="/login" element={<Login />} />
					<Route path="/forgot-password" element={<ForgotPassword />} />
					<Route path="/reset-password" element={<ResetPassword />} />
				</Route>

				<Route element={<RequireAuth />}>
					<Route path="/" element={<Navigate to="/dashboard" replace />} />
					<Route path="/dashboard" element={<Dashboard />} />
					<Route path="/employees" element={<RoleRoute allow={["admin", "hr"]}><EmployeesList /></RoleRoute>} />
					<Route path="/employees/new" element={<RoleRoute allow={["admin", "hr"]}><AddEmployee /></RoleRoute>} />
					<Route path="/employees/:id" element={<RoleRoute allow={["admin", "hr"]}><EmployeeProfile /></RoleRoute>} />
					<Route path="/attendance" element={<Attendance />} />
					<Route path="/leave" element={<Leave />} />
					<Route path="/payroll" element={<Payroll />} />
					<Route path="/payroll/:id" element={<Payslip />} />
					<Route path="/performance" element={<PerformanceRoute><Performance /></PerformanceRoute>} />
					<Route path="/reports" element={<RoleRoute allow={["admin", "hr"]}><Reports /></RoleRoute>} />
					<Route path="/settings" element={<RoleRoute allow={["admin"]}><Settings /></RoleRoute>} />
					<Route path="/policies" element={<Policies />} />
					<Route path="/announcements" element={<Announcements />} />
					<Route path="/onboarding" element={<Onboarding />} />
					<Route path="/offboarding" element={<Offboarding />} />
					<Route path="/departments" element={<RoleRoute allow={["admin"]}><Departments /></RoleRoute>} />
					<Route path="/designations" element={<RoleRoute allow={["admin"]}><Designations /></RoleRoute>} />
					<Route path="/my-profile" element={<MyProfile />} />
					<Route path="/team" element={<TeamRoute><Team /></TeamRoute>} />
				</Route>

				<Route path="*" element={<Navigate to="/dashboard" replace />} />
			</Routes>
		</BrowserRouter>
	);
}
