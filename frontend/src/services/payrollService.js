import { PAYROLL_CURRENT, PAYROLL_TOTALS, PAYROLL_TREND, SALARY_STRUCTURE } from "@/mock-data";
import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";

export const payrollService = {
  getCurrentPayroll: () => PAYROLL_CURRENT,
  getPayrollTotals: () => PAYROLL_TOTALS,
  getPayrollTrend: () => PAYROLL_TREND,
  getSalaryStructure: () => SALARY_STRUCTURE,
  getPayrollByEmployeeId: (employeeId) => PAYROLL_CURRENT.find((item) => item.employeeId === employeeId) || null,
  fetchPayroll: async () => {
    const response = await apiClient.get("/payroll");
    return getApiItem(response, "payroll");
  },
  fetchPayrollItems: async (period) => {
    const response = await apiClient.get("/payroll/items", { params: period ? { period } : {} });
    return getApiList(response, "payrollItems");
  },
  fetchPayslip: async (id) => {
    const response = await apiClient.get(`/payroll/payslips/${id}`);
    return getApiItem(response, "payslip");
  },
  fetchPayrollRuns: async () => {
    const response = await apiClient.get("/payroll/runs");
    return getApiList(response, "payrollRuns");
  },
  generatePayroll: async (period) => {
    const response = await apiClient.post("/payroll/runs/generate", period ? { period } : {});
    return getApiItem(response, "payrollRun");
  },
  markRunPaid: async (id) => {
    const response = await apiClient.patch(`/payroll/runs/${id}/paid`);
    return getApiItem(response, "payrollRun");
  },
};
