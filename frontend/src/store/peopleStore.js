import { create } from "zustand";
import { persist } from "zustand/middleware";

import { employeeService } from "@/services/employeeService";
import { getApiErrorMessage } from "@/services/apiResponse";
import { getEmployeeIdentity } from "@/utils/hierarchy";

function buildEmployeeRecord(input, existingEmployees, departments) {
  const firstName = input.firstName?.trim() || "";
  const lastName = input.lastName?.trim() || "";
  const department = departments.find((item) => String(item.id) === String(input.departmentId)) || null;
  const reportingManager = existingEmployees.find((employee) => String(employee.id) === String(input.reportingManagerId)) || null;
  const designation = input.designation?.trim() || input.title?.trim() || "Employee";
  const employeeId = input.employeeId || `EMP-${Date.now().toString().slice(-6)}`;

  return {
    id: employeeId,
    code: input.code || `EMP-${employeeId.slice(-4)}`,
    name: input.name || `${firstName} ${lastName}`.trim(),
    firstName,
    lastName,
    email: input.email,
    phone: input.phone,
    avatar: input.avatar || "",
    department: department?.name || input.department || "",
    departmentId: department?.id || input.departmentId || null,
    title: designation,
    designation,
    designationId: input.designationId || null,
    employmentType: input.employmentType || "Full-time",
    location: input.location || "",
    manager: reportingManager?.name || "-",
    reportingManagerId: reportingManager?.id || null,
    reportingManagerName: reportingManager?.name || null,
    joinedAt: input.joinedAt || new Date().toISOString().slice(0, 10),
    status: input.status || "Active",
    salary: Number(input.salary) || 0,
    currency: input.currency || "INR",
    skills: input.skills || [],
    role: input.role || "employee",
    isManager: input.isManager ?? /manager|lead|head/i.test(designation),
  };
}

export const usePeopleStore = create(
  persist(
    (set, get) => ({
      employees: [],
      departments: [],
      designations: [],
      isLoading: false,
      error: null,
      fetchOrganizationStructure: async () => {
        try {
          const [departments, designations] = await Promise.all([
            employeeService.fetchDepartments(),
            employeeService.fetchDesignations(),
          ]);

          set({
            departments,
            designations,
            error: null,
          });
        } catch (error) {
          set({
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
          return null;
        }
      },
      addEmployee: async (input) => {
        const localEmployee = buildEmployeeRecord(input, get().employees, get().departments);
        const backendEmployee = await employeeService.createEmployee({
          name: localEmployee.name,
          email: localEmployee.email,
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
          salary: localEmployee.salary,
          salaryEffectiveFrom: localEmployee.joinedAt,
          currency: localEmployee.currency,
        });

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
        if (updates.department !== undefined) backendUpdates.department = updates.department;
        if (updates.departmentId !== undefined) backendUpdates.departmentId = updates.departmentId;
        if (updates.phone !== undefined) backendUpdates.phone = updates.phone;
        if (updates.designation !== undefined) backendUpdates.designation = updates.designation;
        if (updates.designationId !== undefined) backendUpdates.designationId = updates.designationId;
        if (updates.avatar !== undefined) backendUpdates.avatar = updates.avatar;
        if (updates.joinedAt !== undefined) backendUpdates.joiningDate = updates.joinedAt;
        if (updates.status !== undefined) backendUpdates.status = updates.status;
        if (updates.reportingManagerId !== undefined) backendUpdates.reportingManagerId = updates.reportingManagerId;
        if (updates.salary !== undefined) backendUpdates.salary = updates.salary;
        if (updates.salaryEffectiveFrom !== undefined) backendUpdates.salaryEffectiveFrom = updates.salaryEffectiveFrom;
        if (updates.currency !== undefined) backendUpdates.currency = updates.currency;

        const backendEmployee = await employeeService.updateEmployee(employeeId, backendUpdates);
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
      forceDeleteEmployee: async (employeeId) => {
        await employeeService.forceDeleteEmployee(employeeId);
        set((state) => ({
          employees: state.employees.filter((employee) => String(employee.id) !== String(employeeId)),
          error: null,
        }));
      },
      getEmployeeById: (employeeId) => get().employees.find((employee) => String(employee.id) === String(employeeId)),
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
