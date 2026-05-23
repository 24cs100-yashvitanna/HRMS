import { CURRENT_USER, DEPARTMENTS, EMPLOYEES, ROLES } from "@/mock-data";

export const employeeService = {
  getEmployees: () => EMPLOYEES,
  getDepartments: () => DEPARTMENTS,
  getRoles: () => ROLES,
  getCurrentUser: () => CURRENT_USER,
  getEmployeeByIndex: (index) => EMPLOYEES[index] || null,
};
