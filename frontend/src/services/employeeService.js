import { apiClient } from "@/services/apiClient";
import { CURRENT_USER, DEPARTMENTS, EMPLOYEES, ROLES } from "@/mock-data";

const getFallbackEmployee = (index = 0) => EMPLOYEES[index % EMPLOYEES.length] || {};

const mapBackendEmployee = (employee, fallback = getFallbackEmployee()) => ({
  ...fallback,
  id: String(employee.id),
  code: fallback.code || `EMP-${employee.id}`,
  name: employee.name,
  email: employee.email,
  role: employee.role || "employee",
  title: fallback.title || employee.role || "Employee",
  designation: fallback.designation || fallback.title || employee.role || "Employee",
  joinedAt: employee.createdAt?.slice(0, 10) || fallback.joinedAt,
  createdAt: employee.createdAt,
});

export const employeeService = {
  getEmployees: () => EMPLOYEES,
  getDepartments: () => DEPARTMENTS,
  getRoles: () => ROLES,
  getCurrentUser: () => CURRENT_USER,
  getEmployeeByIndex: (index) => EMPLOYEES[index] || null,
  fetchEmployees: async () => {
    const response = await apiClient.get("/employees");
    return response.data.data.employees.map((employee, index) => mapBackendEmployee(employee, getFallbackEmployee(index)));
  },
  fetchEmployeeById: async (id) => {
    const response = await apiClient.get(`/employees/${id}`);
    return mapBackendEmployee(response.data.data.employee, getFallbackEmployee());
  },
  createEmployee: async (input, fallback = getFallbackEmployee()) => {
    const response = await apiClient.post("/employees", {
      name: input.name,
      email: input.email,
      password: input.password,
      role: input.role,
    });
    return mapBackendEmployee(response.data.data.employee, fallback);
  },
  updateEmployee: async (id, updates, fallback = getFallbackEmployee()) => {
    const response = await apiClient.put(`/employees/${id}`, updates);
    return mapBackendEmployee(response.data.data.employee, fallback);
  },
};
