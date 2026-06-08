import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApiService } from "@/services/authApiService";
import { clearStoredToken, getStoredToken, setStoredToken } from "@/services/apiClient";

const normalizeBackendUser = (employee) => ({
  email: employee.email,
  name: employee.name,
  role: employee.role || "employee",
  title: employee.designation || employee.role || "Employee",
  designation: employee.designation || employee.role || "Employee",
  designationId: employee.designationId ? String(employee.designationId) : null,
  department: employee.department || "HRMS",
  departmentId: employee.departmentId ? String(employee.departmentId) : "hrms",
  avatar: employee.avatar || "",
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
    (set) => ({
      user: null,
      isAuthenticated: false,
      isAuthLoading: true,
      hasRestoredSession: false,
      token: getStoredToken(),
      login: async ({ email, password } = {}) => {
        const result = await authApiService.login({ email, password });
        setStoredToken(result.token);
        set({
          user: normalizeBackendUser(result.employee),
          token: result.token,
          isAuthenticated: true,
          isAuthLoading: false,
          hasRestoredSession: true,
        });
      },
      restoreSession: async () => {
        const token = getStoredToken();

        if (!token) {
          set({ user: null, token: null, isAuthenticated: false, isAuthLoading: false, hasRestoredSession: true });
          return;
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
