import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApiService } from "@/services/authApiService";
import { clearStoredToken, getStoredToken, setStoredToken } from "@/services/apiClient";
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

const DEMO_PASSWORD = "demo1234";
const DEMO_TOKEN_PREFIX = "demo-token";
const DEMO_AUTH_ENABLED = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_AUTH === "true";

const normalizeDemoUser = (account) => ({
  email: account.email,
  name: account.name,
  role: account.role || "employee",
  title: account.title || account.designation || "Employee",
  designation: account.designation || account.title || "Employee",
  designationId: account.designationId || null,
  department: account.department || "HRMS",
  departmentId: account.departmentId ? String(account.departmentId) : "hrms",
  avatar: account.avatar,
  phone: account.phone || "",
  location: account.location || "",
  employeeId: account.employeeId,
  reportingManagerId: account.reportingManagerId || null,
  isManager: isManager(account),
  directReportsCount: account.directReportsCount || 0,
});

const getDemoAccount = ({ email, accountKey, role }) => {
  const selectedAccount = DEMO_ACCOUNTS[accountKey] || DEMO_ACCOUNTS[role];
  const normalizedEmail = email?.trim().toLowerCase();

  if (selectedAccount?.email?.toLowerCase() === normalizedEmail) {
    return selectedAccount;
  }

  return Object.values(DEMO_ACCOUNTS).find((account) => account.email.toLowerCase() === normalizedEmail);
};

const normalizeBackendUser = (employee) => ({
  email: employee.email,
  name: employee.name,
  role: employee.role || "employee",
  title: employee.designation || employee.role || "Employee",
  designation: employee.designation || employee.role || "Employee",
  designationId: employee.designationId ? String(employee.designationId) : null,
  department: employee.department || "HRMS",
  departmentId: employee.departmentId ? String(employee.departmentId) : "hrms",
  avatar: CURRENT_USER.avatar,
  phone: employee.phone || "",
  location: "",
  employeeId: employee.id,
  reportingManagerId: employee.reportingManagerId ? String(employee.reportingManagerId) : null,
  isManager: Boolean(employee.isManager),
  directReportsCount: Number(employee.directReportsCount || 0),
  createdAt: employee.createdAt,
});

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isAuthLoading: true,
      hasRestoredSession: false,
      token: getStoredToken(),
      // role can be "admin" | "hr" | "employee"
      login: async ({ email, password, role, accountKey } = {}) => {
        try {
          const result = await authApiService.login({ email, password });
          setStoredToken(result.token);
          set({
            user: normalizeBackendUser(result.employee),
            token: result.token,
            isAuthenticated: true,
            isAuthLoading: false,
            hasRestoredSession: true,
          });
        } catch (error) {
          const demoAccount = getDemoAccount({ email, accountKey, role });

          if (DEMO_AUTH_ENABLED && demoAccount && password === DEMO_PASSWORD) {
            const demoToken = `${DEMO_TOKEN_PREFIX}:${demoAccount.email}`;
            setStoredToken(demoToken);
            set({
              user: normalizeDemoUser(demoAccount),
              token: demoToken,
              isAuthenticated: true,
              isAuthLoading: false,
              hasRestoredSession: true,
            });
            return;
          }

          throw error;
        }
      },
      restoreSession: async () => {
        const token = getStoredToken();

        if (!token) {
          set({ user: null, token: null, isAuthenticated: false, isAuthLoading: false, hasRestoredSession: true });
          return;
        }

        if (DEMO_AUTH_ENABLED && token.startsWith(`${DEMO_TOKEN_PREFIX}:`)) {
          const email = token.slice(`${DEMO_TOKEN_PREFIX}:`.length);
          const demoAccount = getDemoAccount({ email });

          if (demoAccount) {
            set({
              user: normalizeDemoUser(demoAccount),
              token,
              isAuthenticated: true,
              isAuthLoading: false,
              hasRestoredSession: true,
            });
            return;
          }
        }

        set({ isAuthLoading: true, token });

        try {
          const employee = await authApiService.getCurrentUser();
          set({
            user: normalizeBackendUser(employee),
            token,
            isAuthenticated: true,
            isAuthLoading: false,
            hasRestoredSession: true,
          });
        } catch (error) {
          clearStoredToken();
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isAuthLoading: false,
            hasRestoredSession: true,
          });
        }
      },
      logout: () => {
        clearStoredToken();
        set({ user: null, token: null, isAuthenticated: false, isAuthLoading: false, hasRestoredSession: true });
      },
    }),
    {
      name: "nw-auth",
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        token: state.token,
        hasRestoredSession: state.hasRestoredSession,
      }),
    }
  )
);
