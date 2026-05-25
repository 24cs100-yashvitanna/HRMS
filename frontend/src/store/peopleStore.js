import { create } from "zustand";
import { persist } from "zustand/middleware";

import { employeeService } from "@/services/employeeService";
import { getEmployeeIdentity } from "@/utils/hierarchy";

const INITIAL_EMPLOYEES = employeeService.getEmployees();
const DEPARTMENTS = employeeService.getDepartments();
const DEFAULT_EMPLOYEE_PASSWORD = "password123";

function buildEmployeeRecord(input, existingEmployees) {
  const firstName = input.firstName?.trim() || "New";
  const lastName = input.lastName?.trim() || "Hire";
  const department = DEPARTMENTS.find((item) => item.id === input.departmentId) || DEPARTMENTS[0];
  const reportingManager = existingEmployees.find((employee) => employee.id === input.reportingManagerId) || null;
  const designation = input.designation?.trim() || input.title?.trim() || "Employee";
  const employeeId = input.employeeId || `EMP-${Date.now().toString().slice(-6)}`;

  return {
    id: employeeId,
    code: input.code || `NW-${employeeId.slice(-4)}`,
    name: input.name || `${firstName} ${lastName}`,
    firstName,
    lastName,
    email: input.email,
    phone: input.phone,
    avatar: input.avatar || existingEmployees[0]?.avatar,
    department: department.name,
    departmentId: department.id,
    title: designation,
    designation,
    employmentType: input.employmentType || "Full-time",
    location: input.location || "Bangalore, IN",
    manager: reportingManager?.name || "—",
    reportingManagerId: reportingManager?.id || null,
    reportingManagerName: reportingManager?.name || null,
    joinedAt: input.joinedAt || new Date().toISOString().slice(0, 10),
    birthday: input.birthday || "1995-01-01",
    status: input.status || "Active",
    salary: Number(input.salary) || 0,
    currency: input.currency || "INR",
    skills: input.skills || [],
    role: input.role || "employee",
    isManager: input.isManager ?? /manager|lead|head/i.test(designation),
  };
}

const seededEmployees = INITIAL_EMPLOYEES.map((employee) => ({
  ...employee,
  ...getEmployeeIdentity(employee),
}));

export const usePeopleStore = create(
  persist(
    (set, get) => ({
      employees: seededEmployees,
      isLoading: false,
      error: null,
      fetchEmployees: async () => {
        set({ isLoading: true, error: null });

        try {
          const employees = await employeeService.fetchEmployees();
          set({
            employees: employees.map((employee) => ({
              ...employee,
              ...getEmployeeIdentity(employee),
            })),
            isLoading: false,
          });
        } catch (error) {
          set({
            isLoading: false,
            error: error?.response?.data?.message || "Unable to load employees from backend",
          });
        }
      },
      fetchEmployeeById: async (employeeId) => {
        try {
          const employee = await employeeService.fetchEmployeeById(employeeId);
          const normalizedEmployee = {
            ...employee,
            ...getEmployeeIdentity(employee),
          };

          set((state) => {
            const exists = state.employees.some((item) => item.id === normalizedEmployee.id);
            return {
              employees: exists
                ? state.employees.map((item) => (item.id === normalizedEmployee.id ? { ...item, ...normalizedEmployee } : item))
                : [normalizedEmployee, ...state.employees],
              error: null,
            };
          });

          return normalizedEmployee;
        } catch (error) {
          set({ error: error?.response?.data?.message || "Unable to load employee from backend" });
          return get().getEmployeeById(employeeId);
        }
      },
      addEmployee: async (input) => {
        const localEmployee = buildEmployeeRecord(input, get().employees);
        const backendEmployee = await employeeService.createEmployee({
          name: localEmployee.name,
          email: localEmployee.email,
          password: input.password || DEFAULT_EMPLOYEE_PASSWORD,
          role: localEmployee.role,
          department: localEmployee.department,
          phone: localEmployee.phone,
          designation: localEmployee.designation,
          avatar: localEmployee.avatar,
          joiningDate: localEmployee.joinedAt,
          status: localEmployee.status,
        }, localEmployee);

        const created = {
          ...localEmployee,
          ...backendEmployee,
          id: backendEmployee.id,
          code: localEmployee.code,
        };

        set((state) => ({
          employees: [created, ...state.employees],
          error: null,
        }));

        return created;
      },
      updateEmployee: async (employeeId, updates) => {
        const backendUpdates = {};

        if (updates.name !== undefined) backendUpdates.name = updates.name;
        if (updates.email !== undefined) backendUpdates.email = updates.email;
        if (updates.role !== undefined) backendUpdates.role = updates.role;
        if (updates.password !== undefined) backendUpdates.password = updates.password;
        if (updates.department !== undefined) backendUpdates.department = updates.department;
        if (updates.phone !== undefined) backendUpdates.phone = updates.phone;
        if (updates.designation !== undefined) backendUpdates.designation = updates.designation;
        if (updates.avatar !== undefined) backendUpdates.avatar = updates.avatar;
        if (updates.joinedAt !== undefined) backendUpdates.joiningDate = updates.joinedAt;
        if (updates.status !== undefined) backendUpdates.status = updates.status;

        const currentEmployee = get().getEmployeeById(employeeId);
        const backendEmployee = await employeeService.updateEmployee(employeeId, backendUpdates, {
          ...currentEmployee,
          ...updates,
        });
        let updated = backendEmployee;

        set((state) => ({
          employees: state.employees.map((employee) => {
            if (employee.id !== employeeId) return employee;
            updated = { ...employee, ...backendEmployee, ...updates, id: backendEmployee.id };
            return updated;
          }),
          error: null,
        }));

        return updated;
      },
      getEmployeeById: (employeeId) => get().employees.find((employee) => employee.id === employeeId),
      getEmployeeByEmail: (email) => get().employees.find((employee) => employee.email === email),
    }),
    {
      name: "futurrizon-people",
      partialize: (state) => ({ employees: state.employees }),
    }
  )
);
