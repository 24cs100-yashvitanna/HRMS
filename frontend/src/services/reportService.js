import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const REPORT_TYPES = [
  { id: "employees", label: "Employees" },
  { id: "attendance", label: "Attendance" },
  { id: "leave", label: "Leave" },
  { id: "payroll", label: "Payroll" },
  { id: "lifecycle", label: "Onboarding/Offboarding" },
  { id: "performance", label: "Performance" },
  { id: "departments", label: "Departments" },
];

const filenameFromDisposition = (header, fallback) => {
  const match = String(header || "").match(/filename="([^"]+)"/);
  return match?.[1] || fallback;
};

export const reportService = {
  fetchDashboard: async () => {
    const response = await apiClient.get("/reports");
    return getApiItem(response, "reports");
  },

  fetchReport: async (type, params = {}) => {
    const response = await apiClient.get(`/reports/${type}`, { params });
    return getApiItem(response, "report");
  },

  exportReport: async (type, format, params = {}) => {
    const response = await apiClient.get(`/reports/${type}/export`, {
      params: { ...params, format },
      responseType: "blob",
    });
    const extension = format === "excel" ? "xlsx" : format;
    const filename = filenameFromDisposition(response.headers["content-disposition"], `${type}-report.${extension}`);
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return filename;
  },
};
