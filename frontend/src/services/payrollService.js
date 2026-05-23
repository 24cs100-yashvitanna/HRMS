import { PAYROLL_CURRENT, PAYROLL_TOTALS, PAYROLL_TREND, SALARY_STRUCTURE } from "@/mock-data";

export const payrollService = {
  getCurrentPayroll: () => PAYROLL_CURRENT,
  getPayrollTotals: () => PAYROLL_TOTALS,
  getPayrollTrend: () => PAYROLL_TREND,
  getSalaryStructure: () => SALARY_STRUCTURE,
  getPayrollByEmployeeId: (employeeId) => PAYROLL_CURRENT.find((item) => item.employeeId === employeeId) || null,
};
