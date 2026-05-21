import { useEffect } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";

import AppLayout from "@/layouts/AppLayout";
import AuthLayout from "@/layouts/AuthLayout";

import Login from "@/pages/auth/Login";
import ForgotPassword from "@/pages/auth/ForgotPassword";
import ResetPassword from "@/pages/auth/ResetPassword";

import Dashboard from "@/pages/Dashboard";
import EmployeesList from "@/pages/employees/EmployeesList";
import EmployeeProfile from "@/pages/employees/EmployeeProfile";
import AddEmployee from "@/pages/employees/AddEmployee";
import Attendance from "@/pages/attendance/Attendance";
import Leave from "@/pages/leave/Leave";
import Payroll from "@/pages/payroll/Payroll";
import Payslip from "@/pages/payroll/Payslip";
import Recruitment from "@/pages/recruitment/Recruitment";
import Performance from "@/pages/performance/Performance";
import Reports from "@/pages/reports/Reports";
import Settings from "@/pages/settings/Settings";

// New role-based pages
import Departments from "@/pages/admin/Departments";
import Designations from "@/pages/admin/Designations";
import Policies from "@/pages/workplace/Policies";
import Announcements from "@/pages/workplace/Announcements";
import Onboarding from "@/pages/workplace/Onboarding";
import MyProfile from "@/pages/employee/MyProfile";
import Team from "@/pages/manager/Team";

import { useAuthStore, isManager } from "@/store/authStore";

function PrivateRoute({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

function RoleRoute({ allow, children }) {
  const user = useAuthStore((s) => s.user);
  if (!user) return <Navigate to="/login" replace />;
  if (allow.includes(user.role)) return children;
  // also allow manager (employee with manager designation) when "manager" listed
  if (allow.includes("manager") && user.role === "employee" && isManager(user)) return children;
  return <Navigate to="/dashboard" replace />;
}

function App() {
  useEffect(() => {
    document.title = "Northwind HR — Enterprise HRMS";
  }, []);

  return (
    <div className="App font-sans">
      <BrowserRouter>
        <Routes>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>

          <Route
            element={
              <PrivateRoute>
                <AppLayout />
              </PrivateRoute>
            }
          >
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />

            {/* Admin & HR */}
            <Route path="/employees" element={<RoleRoute allow={["admin","hr"]}><EmployeesList /></RoleRoute>} />
            <Route path="/employees/new" element={<RoleRoute allow={["admin","hr"]}><AddEmployee /></RoleRoute>} />
            <Route path="/employees/:id" element={<RoleRoute allow={["admin","hr"]}><EmployeeProfile /></RoleRoute>} />
            <Route path="/recruitment" element={<RoleRoute allow={["admin","hr"]}><Recruitment /></RoleRoute>} />
            <Route path="/performance" element={<RoleRoute allow={["admin","hr"]}><Performance /></RoleRoute>} />
            <Route path="/reports" element={<RoleRoute allow={["admin","hr"]}><Reports /></RoleRoute>} />

            {/* Admin only */}
            <Route path="/departments" element={<RoleRoute allow={["admin"]}><Departments /></RoleRoute>} />
            <Route path="/designations" element={<RoleRoute allow={["admin"]}><Designations /></RoleRoute>} />
            <Route path="/settings" element={<RoleRoute allow={["admin"]}><Settings /></RoleRoute>} />

            {/* All roles — components handle role-aware rendering internally */}
            <Route path="/attendance" element={<Attendance />} />
            <Route path="/leave" element={<Leave />} />
            <Route path="/payroll" element={<Payroll />} />
            <Route path="/payroll/:id" element={<Payslip />} />
            <Route path="/policies" element={<Policies />} />
            <Route path="/announcements" element={<Announcements />} />
            <Route path="/onboarding" element={<Onboarding />} />

            {/* Employee */}
            <Route path="/my-profile" element={<RoleRoute allow={["employee"]}><MyProfile /></RoleRoute>} />

            {/* Manager extra */}
            <Route path="/team" element={<RoleRoute allow={["manager"]}><Team /></RoleRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster richColors position="top-right" />
    </div>
  );
}

export default App;
