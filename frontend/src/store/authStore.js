import { create } from "zustand";
import { persist } from "zustand/middleware";
import { CURRENT_USER, EMPLOYEES } from "@/mock-data/employees";

// Demo accounts for role-based login (frontend-only, no real auth)
// All passwords: "demo1234"
export const DEMO_ACCOUNTS = {
  admin: {
    email: "admin@northwind.co",
    name: "Maya Okonkwo",
    role: "admin",
    title: "Head of People",
    designation: "Department Head",
    department: "People Ops",
    departmentId: "people",
    avatar: CURRENT_USER.avatar,
    phone: CURRENT_USER.phone,
    location: CURRENT_USER.location,
  },
  hr: {
    email: "hr@northwind.co",
    name: "Amara Diallo",
    role: "hr",
    title: "HR Manager",
    designation: "HR Manager",
    department: "People Ops",
    departmentId: "people",
    avatar: EMPLOYEES[3]?.avatar,
    phone: EMPLOYEES[3]?.phone,
    location: EMPLOYEES[3]?.location,
  },
  employee: {
    email: "employee@northwind.co",
    name: "Idris Khan",
    role: "employee",
    title: "Senior Software Engineer",
    designation: "Senior Software Engineer",
    department: "Engineering",
    departmentId: "eng",
    avatar: EMPLOYEES[8]?.avatar,
    phone: EMPLOYEES[8]?.phone,
    location: EMPLOYEES[8]?.location,
    employeeId: EMPLOYEES[8]?.id,
  },
  manager: {
    email: "manager@northwind.co",
    name: "Aisha Bennett",
    role: "employee", // still an employee — but designation grants extra team features
    title: "Engineering Manager",
    designation: "Engineering Manager",
    department: "Engineering",
    departmentId: "eng",
    avatar: EMPLOYEES[13]?.avatar,
    phone: EMPLOYEES[13]?.phone,
    location: EMPLOYEES[13]?.location,
    employeeId: EMPLOYEES[13]?.id,
  },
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
