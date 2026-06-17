import { apiClient } from "@/services/apiClient";
import { getApiData, getApiItem, getApiList } from "@/services/apiResponse";

const ROLE_OPTIONS = [
  { id: "admin", name: "Admin", users: 0, permissions: "Full access" },
  { id: "hr", name: "HR", users: 0, permissions: "People operations" },
  { id: "employee", name: "Employee", users: 0, permissions: "Self service" },
];

const DEPARTMENT_COLORS = ["#2563eb", "#7c3aed", "#059669", "#d97706", "#dc2626", "#0891b2"];

const mapBackendDepartment = (department, index = 0) => ({
  id: String(department.id),
  name: department.name,
  head: department.headName || "-",
  headId: department.headId ? String(department.headId) : null,
  members: department.employeeCount ?? 0,
  color: DEPARTMENT_COLORS[index % DEPARTMENT_COLORS.length],
});

const mapBackendDesignation = (designation) => ({
  id: String(designation.id),
  name: designation.name,
  departmentId: designation.departmentId ? String(designation.departmentId) : null,
  department: designation.departmentName || "-",
  level: designation.isManager ? "M" : "IC",
  isManager: Boolean(designation.isManager),
  count: designation.employeeCount ?? 0,
});

const mapBackendEmployee = (employee = {}) => ({
  ...employee,
  id: String(employee.id || ""),
  code: employee.code || `EMP-${employee.id || ""}`,
  name: employee.name || "",
  email: employee.email || "",
  role: employee.role || "employee",
  phone: employee.phone || "",
  avatar: employee.avatar || "",
  department: employee.department || "",
  departmentId: employee.departmentId ? String(employee.departmentId) : null,
  title: employee.designation || employee.role || "Employee",
  designation: employee.designation || employee.role || "Employee",
  designationId: employee.designationId ? String(employee.designationId) : null,
  joinedAt: employee.joiningDate?.slice(0, 10) || employee.createdAt?.slice(0, 10) || "",
  joiningDate: employee.joiningDate || null,
  status: employee.status || "",
  reportingManagerId: employee.reportingManagerId ? String(employee.reportingManagerId) : null,
  reportingManagerName: employee.reportingManagerName || null,
  manager: employee.reportingManagerName || "-",
  isManager: Boolean(employee.isManager),
  directReportsCount: Number(employee.directReportsCount || 0),
  createdAt: employee.createdAt || null,
  location: employee.location || "",
  salary: Number(employee.salary || 0),
});

export const employeeService = {
  getEmployees: () => [],
  getDepartments: () => [],
  getDesignations: () => [],
  getRoles: () => ROLE_OPTIONS,
  getCurrentUser: () => null,
  getEmployeeByIndex: () => null,
  fetchDepartments: async () => {
    const response = await apiClient.get("/departments");
    return getApiList(response, "departments").map(mapBackendDepartment);
  },
  createDepartment: async (input) => {
    const response = await apiClient.post("/departments", input);
    return mapBackendDepartment(getApiItem(response, "department"));
  },
  updateDepartment: async (id, input) => {
    const response = await apiClient.put(`/departments/${id}`, input);
    return mapBackendDepartment(getApiItem(response, "department"));
  },
  deleteDepartment: async (id) => {
    await apiClient.delete(`/departments/${id}`);
  },
  fetchDesignations: async () => {
    const response = await apiClient.get("/designations");
    return getApiList(response, "designations").map(mapBackendDesignation);
  },
  createDesignation: async (input) => {
    const response = await apiClient.post("/designations", input);
    return mapBackendDesignation(getApiItem(response, "designation"));
  },
  updateDesignation: async (id, input) => {
    const response = await apiClient.put(`/designations/${id}`, input);
    return mapBackendDesignation(getApiItem(response, "designation"));
  },
  deleteDesignation: async (id) => {
    await apiClient.delete(`/designations/${id}`);
  },
  fetchEmployees: async () => {
    const response = await apiClient.get("/employees");
    return getApiList(response, "employees").map(mapBackendEmployee);
  },
  downloadImportTemplate: async (format = "xlsx") => {
    const response = await apiClient.get(`/employees/import/template?format=${encodeURIComponent(format)}`, {
      responseType: "blob",
    });
    return response.data;
  },
  importEmployees: async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post("/employees/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      validateStatus: (status) => status < 500,
    });
    const data = getApiData(response);
    return {
      ...data,
      created: Array.isArray(data.created) ? data.created.map(mapBackendEmployee) : [],
      errors: Array.isArray(data.errors) ? data.errors : [],
    };
  },
  fetchEmployeeById: async (id) => {
    const response = await apiClient.get(`/employees/${id}`);
    return mapBackendEmployee(getApiItem(response, "employee"));
  },
  createEmployee: async (input) => {
    const response = await apiClient.post("/employees", {
      name: input.name,
      email: input.email,
      role: input.role,
      department: input.department,
      departmentId: input.departmentId,
      phone: input.phone,
      designation: input.designation,
      designationId: input.designationId,
      avatar: input.avatar,
      joiningDate: input.joiningDate,
      status: input.status,
      reportingManagerId: input.reportingManagerId,
      salary: input.salary,
      salaryEffectiveFrom: input.salaryEffectiveFrom,
      currency: input.currency || "INR",
    });
    return mapBackendEmployee(getApiItem(response, "employee"));
  },
  updateEmployee: async (id, updates) => {
    const response = await apiClient.put(`/employees/${id}`, updates);
    return mapBackendEmployee(getApiItem(response, "employee"));
  },
  forceDeleteEmployee: async (id) => {
    await apiClient.delete(`/employees/${id}`);
  },
};
