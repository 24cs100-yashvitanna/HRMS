import { create } from "zustand";
import { persist } from "zustand/middleware";

import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { getEmployeeIdentity } from "@/utils/hierarchy";

const INITIAL_EMPLOYEES = employeeService.getEmployees();
const DEFAULT_DEPARTMENTS = employeeService.getDepartments();
const DEFAULT_DESIGNATIONS = employeeService.getDesignations();
const DEFAULT_EMPLOYEE_PASSWORD = "password123";

function buildEmployeeRecord(input, existingEmployees, departments) {
  const firstName = input.firstName?.trim() || "New";
  const lastName = input.lastName?.trim() || "Hire";
  const department = departments.find((item) => item.id === input.departmentId) || departments[0] || DEFAULT_DEPARTMENTS[0];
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
    designationId: input.designationId || null,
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
      departments: DEFAULT_DEPARTMENTS,
      designations: DEFAULT_DESIGNATIONS,
      isLoading: false,
      error: null,
      fetchOrganizationStructure: async () => {
        try {
          const [departments, designations] = await Promise.all([
            employeeService.fetchDepartments(),
            employeeService.fetchDesignations(),
          ]);

          set({
            departments: departments.length ? departments : DEFAULT_DEPARTMENTS,
            designations: designations.length ? designations : DEFAULT_DESIGNATIONS,
            error: null,
          });
        } catch (error) {
          set({
            departments: DEFAULT_DEPARTMENTS,
            designations: DEFAULT_DESIGNATIONS,
            error: getApiErrorMessage(error, "Unable to load organization structure from backend"),
          });
        }
      },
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
            error: getApiErrorMessage(error, "Unable to load employees from backend"),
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
          set({ error: getApiErrorMessage(error, "Unable to load employee from backend") });
          if (error?.response?.status === 401 || error?.response?.status === 403 || error?.response?.status === 404) {
            return null;
          }
          return get().getEmployeeById(employeeId);
        }
      },
      addEmployee: async (input) => {
        const localEmployee = buildEmployeeRecord(input, get().employees, get().departments);
        const backendEmployee = await employeeService.createEmployee({
          name: localEmployee.name,
          email: localEmployee.email,
          password: input.password || DEFAULT_EMPLOYEE_PASSWORD,
          role: localEmployee.role,
          department: localEmployee.department,
          departmentId: localEmployee.departmentId,
          phone: localEmployee.phone,
          designation: localEmployee.designation,
          designationId: input.designationId || null,
          avatar: localEmployee.avatar,
          joiningDate: localEmployee.joinedAt,
          status: localEmployee.status,
          reportingManagerId: localEmployee.reportingManagerId,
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
      importEmployees: async (file) => {
        const result = await employeeService.importEmployees(file);

        if (result.created?.length) {
          set((state) => {
            const existingIds = new Set(state.employees.map((employee) => String(employee.id)));
            const nextEmployees = [
              ...result.created.filter((employee) => !existingIds.has(String(employee.id))),
              ...state.employees,
            ];
            return {
              employees: nextEmployees,
              error: null,
            };
          });

          await get().fetchEmployees();
        }

        return result;
      },
      updateEmployee: async (employeeId, updates) => {
        const backendUpdates = {};

        if (updates.name !== undefined) backendUpdates.name = updates.name;
        if (updates.email !== undefined) backendUpdates.email = updates.email;
        if (updates.role !== undefined) backendUpdates.role = updates.role;
        if (updates.password !== undefined) backendUpdates.password = updates.password;
        if (updates.department !== undefined) backendUpdates.department = updates.department;
        if (updates.departmentId !== undefined) backendUpdates.departmentId = updates.departmentId;
        if (updates.phone !== undefined) backendUpdates.phone = updates.phone;
        if (updates.designation !== undefined) backendUpdates.designation = updates.designation;
        if (updates.designationId !== undefined) backendUpdates.designationId = updates.designationId;
        if (updates.avatar !== undefined) backendUpdates.avatar = updates.avatar;
        if (updates.joinedAt !== undefined) backendUpdates.joiningDate = updates.joinedAt;
        if (updates.status !== undefined) backendUpdates.status = updates.status;
        if (updates.reportingManagerId !== undefined) backendUpdates.reportingManagerId = updates.reportingManagerId;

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
      partialize: (state) => ({
        employees: state.employees,
        departments: state.departments,
        designations: state.designations,
      }),
    }
  )
);
