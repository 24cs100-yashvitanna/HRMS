import { apiClient } from "@/services/apiClient";
import { getApiData, getApiItem, getApiList } from "@/services/apiResponse";
import { CURRENT_USER, DEPARTMENTS, DESIGNATIONS, EMPLOYEES, ROLES } from "@/mock-data";

const getFallbackEmployee = (index = 0) => EMPLOYEES[index % EMPLOYEES.length] || {};

const findDepartmentId = (departmentName, fallback) => {
  if (fallback.departmentId && /^\d+$/.test(String(fallback.departmentId))) return String(fallback.departmentId);
  if (!departmentName) return fallback.departmentId;
  return DEPARTMENTS.find((department) => department.name === departmentName)?.id || fallback.departmentId;
};

const mapBackendDepartment = (department, index = 0) => ({
  id: String(department.id),
  name: department.name,
  head: department.headName || "—",
  headId: department.headId ? String(department.headId) : null,
  members: department.employeeCount ?? 0,
  color: DEPARTMENTS[index % DEPARTMENTS.length]?.color || "#3a5742",
});

const mapBackendDesignation = (designation) => ({
  id: String(designation.id),
  name: designation.name,
  departmentId: designation.departmentId ? String(designation.departmentId) : null,
  department: designation.departmentName || "—",
  level: designation.isManager ? "M" : "IC",
  isManager: Boolean(designation.isManager),
  count: designation.employeeCount ?? 0,
});

const mapBackendEmployee = (employee, fallback = getFallbackEmployee()) => ({
  ...(employee || {}),
  ...fallback,
  id: String(employee?.id || fallback.id || ""),
  code: fallback.code || `EMP-${employee?.id || ""}`,
  name: employee?.name || fallback.name,
  email: employee?.email || fallback.email,
  role: employee?.role || "employee",
  phone: employee?.phone || fallback.phone,
  avatar: employee?.avatar || fallback.avatar,
  department: employee?.department || fallback.department,
  departmentId: employee?.departmentId ? String(employee.departmentId) : findDepartmentId(employee?.department, fallback),
  title: employee?.designation || fallback.title || employee?.role || "Employee",
  designation: employee?.designation || fallback.designation || fallback.title || employee?.role || "Employee",
  designationId: employee?.designationId ? String(employee.designationId) : fallback.designationId,
  joinedAt: employee?.joiningDate?.slice(0, 10) || employee?.createdAt?.slice(0, 10) || fallback.joinedAt,
  joiningDate: employee?.joiningDate,
  status: employee?.status || fallback.status,
  reportingManagerId: employee?.reportingManagerId ? String(employee.reportingManagerId) : fallback.reportingManagerId,
  reportingManagerName: employee?.reportingManagerName || fallback.reportingManagerName,
  manager: employee?.reportingManagerName || fallback.manager,
  isManager: employee?.isManager ?? fallback.isManager,
  directReportsCount: Number(employee?.directReportsCount || fallback.directReportsCount || 0),
  createdAt: employee?.createdAt,
});

export const employeeService = {
  getEmployees: () => EMPLOYEES,
  getDepartments: () => DEPARTMENTS,
  getDesignations: () => DESIGNATIONS,
  getRoles: () => ROLES,
  getCurrentUser: () => CURRENT_USER,
  getEmployeeByIndex: (index) => EMPLOYEES[index] || null,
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
    return getApiList(response, "employees").map((employee, index) => mapBackendEmployee(employee, getFallbackEmployee(index)));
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
      created: Array.isArray(data.created)
        ? data.created.map((employee, index) => mapBackendEmployee(employee, getFallbackEmployee(index)))
        : [],
      errors: Array.isArray(data.errors) ? data.errors : [],
    };
  },
  fetchEmployeeById: async (id) => {
    const response = await apiClient.get(`/employees/${id}`);
    return mapBackendEmployee(getApiItem(response, "employee"), getFallbackEmployee());
  },
  createEmployee: async (input, fallback = getFallbackEmployee()) => {
    const response = await apiClient.post("/employees", {
      name: input.name,
      email: input.email,
      password: input.password,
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
    });
    return mapBackendEmployee(getApiItem(response, "employee"), fallback);
  },
  updateEmployee: async (id, updates, fallback = getFallbackEmployee()) => {
    const response = await apiClient.put(`/employees/${id}`, updates);
    return mapBackendEmployee(getApiItem(response, "employee"), fallback);
  },
};
