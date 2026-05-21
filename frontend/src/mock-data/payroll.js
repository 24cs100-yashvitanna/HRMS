import { EMPLOYEES } from "./employees";

function rand(s) { const x = Math.sin(s) * 10000; return x - Math.floor(x); }

export const PAYROLL_CURRENT = EMPLOYEES.map((emp, i) => {
  const gross = emp.salary / 12;
  const tax = gross * 0.22;
  const insurance = gross * 0.04;
  const retirement = gross * 0.05;
  const bonus = rand(i + 17) > 0.85 ? gross * 0.1 : 0;
  const net = gross - tax - insurance - retirement + bonus;
  return {
    id: `PR-2026-02-${emp.id}`,
    employeeId: emp.id,
    employeeName: emp.name,
    avatar: emp.avatar,
    department: emp.department,
    title: emp.title,
    period: "Feb 2026",
    gross: Math.round(gross),
    tax: Math.round(tax),
    insurance: Math.round(insurance),
    retirement: Math.round(retirement),
    bonus: Math.round(bonus),
    net: Math.round(net),
    status: rand(i + 23) > 0.85 ? "Pending" : "Paid",
  };
});

export const PAYROLL_TOTALS = (() => {
  const t = PAYROLL_CURRENT.reduce((acc, r) => ({
    gross: acc.gross + r.gross,
    net: acc.net + r.net,
    tax: acc.tax + r.tax,
    bonus: acc.bonus + r.bonus,
  }), { gross: 0, net: 0, tax: 0, bonus: 0 });
  return t;
})();

export const PAYROLL_TREND = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"].map((m, i) => ({
  month: m,
  gross: 410000 + Math.floor(rand(i + 50) * 30000),
  net: 312000 + Math.floor(rand(i + 51) * 22000),
  tax: 88000 + Math.floor(rand(i + 52) * 8000),
}));

export const SALARY_STRUCTURE = [
  { component: "Base Salary", type: "Earning", percent: "—", note: "Fixed monthly base" },
  { component: "Performance Bonus", type: "Earning", percent: "Up to 15%", note: "Quarterly, performance-based" },
  { component: "Housing Allowance", type: "Earning", percent: "10%", note: "Of base salary" },
  { component: "Transport", type: "Earning", percent: "Flat $250", note: "Monthly transport stipend" },
  { component: "Income Tax", type: "Deduction", percent: "22%", note: "Federal income tax" },
  { component: "Health Insurance", type: "Deduction", percent: "4%", note: "Group health plan" },
  { component: "Retirement (401k)", type: "Deduction", percent: "5%", note: "Employer-matched up to 4%" },
];
