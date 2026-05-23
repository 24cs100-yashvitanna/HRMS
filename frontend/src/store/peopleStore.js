import { create } from "zustand";
import { persist } from "zustand/middleware";

import { employeeService } from "@/services/employeeService";
import { getEmployeeIdentity } from "@/utils/hierarchy";

const INITIAL_EMPLOYEES = employeeService.getEmployees();
const DEPARTMENTS = employeeService.getDepartments();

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
      addEmployee: (input) => {
        let created = null;

        set((state) => {
          created = buildEmployeeRecord(input, state.employees);
          return {
            employees: [created, ...state.employees],
          };
        });

        return created;
      },
      updateEmployee: (employeeId, updates) => {
        let updated = null;

        set((state) => ({
          employees: state.employees.map((employee) => {
            if (employee.id !== employeeId) return employee;
            updated = { ...employee, ...updates };
            return updated;
          }),
        }));

        return updated;
      },
      getEmployeeById: (employeeId) => get().employees.find((employee) => employee.id === employeeId),
      getEmployeeByEmail: (email) => get().employees.find((employee) => employee.email === email),
    }),
    { name: "futurrizon-people" }
  )
);
