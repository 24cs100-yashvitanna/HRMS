import { create } from "zustand";
import { persist } from "zustand/middleware";
import { employeeService } from "@/services/employeeService";

const CURRENT_USER = employeeService.getCurrentUser();
const employeeAt = (index) => employeeService.getEmployeeByIndex(index);

const buildAccount = ({ employeeIndex, email, role, fallback }) => {
  const employee = employeeAt(employeeIndex);
  if (!employee) {
    return { ...fallback, email, role };
  }

  return {
    email,
    name: employee.name,
    role,
    title: employee.title,
    designation: employee.designation,
    department: employee.department,
    departmentId: employee.departmentId,
    avatar: employee.avatar,
    phone: employee.phone,
    location: employee.location,
    employeeId: employee.id,
  };
};

// Demo accounts for role-based login (frontend-only, no real auth)
// All passwords: "demo1234"
export const DEMO_ACCOUNTS = {
  admin: buildAccount({
    employeeIndex: 0,
    email: "admin@futurrizon.co",
    role: "admin",
    fallback: {
      name: CURRENT_USER.name,
      title: CURRENT_USER.title,
      designation: CURRENT_USER.designation || CURRENT_USER.title,
      department: CURRENT_USER.department,
      departmentId: CURRENT_USER.departmentId,
      avatar: CURRENT_USER.avatar,
      phone: CURRENT_USER.phone,
      location: CURRENT_USER.location,
      employeeId: CURRENT_USER.id,
    },
  }),
  hr: buildAccount({
    employeeIndex: 1,
    email: "hr@futurrizon.co",
    role: "hr",
    fallback: {
      name: "HR User",
      title: "HR Manager",
      designation: "HR Manager",
      department: "People Ops",
      departmentId: "people",
      avatar: CURRENT_USER.avatar,
      phone: CURRENT_USER.phone,
      location: CURRENT_USER.location,
      employeeId: CURRENT_USER.id,
    },
  }),
  employee: buildAccount({
    employeeIndex: 8,
    email: "employee@futurrizon.co",
    role: "employee",
    fallback: {
      name: "Employee User",
      title: "Employee",
      designation: "Employee",
      department: "Engineering",
      departmentId: "eng",
      avatar: CURRENT_USER.avatar,
      phone: CURRENT_USER.phone,
      location: CURRENT_USER.location,
      employeeId: CURRENT_USER.id,
    },
  }),
  manager: buildAccount({
    employeeIndex: 13,
    email: "manager@futurrizon.co",
    role: "employee", // still an employee - designation grants team features
    fallback: {
      name: "Manager User",
      title: "Manager",
      designation: "Manager",
      department: "Engineering",
      departmentId: "eng",
      avatar: CURRENT_USER.avatar,
      phone: CURRENT_USER.phone,
      location: CURRENT_USER.location,
      employeeId: CURRENT_USER.id,
    },
  }),
};

export const MANAGER_DESIGNATIONS = ["Team Lead", "Engineering Manager", "Manager", "Design Lead", "Department Head", "HR Manager"];

export const isManager = (user) => !!user && MANAGER_DESIGNATIONS.includes(user.designation);

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      // role can be "admin" | "hr" | "employee"
      login: ({ role = "admin", email, accountKey } = {}) => {
        // accountKey overrides role - choose explicit demo account
        const account = (accountKey && DEMO_ACCOUNTS[accountKey]) || DEMO_ACCOUNTS[role] || DEMO_ACCOUNTS.admin;
        set({
          user: { ...account, email: email || account.email },
          isAuthenticated: true,
        });
      },
      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    { name: "nw-auth" }
  )
);
