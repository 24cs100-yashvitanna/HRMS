import { EMPLOYEES } from "./employees";

function rand(s) { const x = Math.sin(s) * 10000; return x - Math.floor(x); }

export const KPI_CATEGORIES = ["Delivery", "Quality", "Collaboration", "Innovation", "Leadership", "Growth"];

export const PERFORMANCE = EMPLOYEES.slice(0, 24).map((emp, i) => {
  const score = 3 + +(rand(i * 9 + 1) * 2).toFixed(1);
  return {
    employeeId: emp.id,
    employee: emp.name,
    avatar: emp.avatar,
    department: emp.department,
    title: emp.title,
    score,
    rating: score >= 4.5 ? "Outstanding" : score >= 4 ? "Exceeds" : score >= 3 ? "Meets" : "Needs Improvement",
    goalsCompleted: Math.floor(rand(i + 7) * 5) + 2,
    goalsTotal: 6,
    lastReview: "2025-Q4",
    nextReview: "2026-Q1",
    kpis: KPI_CATEGORIES.map((c, ci) => ({
      category: c,
      score: 3 + +(rand(i * 13 + ci).toFixed(1)) * 2,
    })),
  };
});

export const GOALS = [
  { id: "G-1", title: "Ship attendance v2 module", owner: "Maya Okonkwo", progress: 78, status: "On Track", quarter: "2026-Q1", dueDate: "2026-03-31" },
  { id: "G-2", title: "Reduce time-to-hire by 20%", owner: "Amara Diallo", progress: 45, status: "At Risk", quarter: "2026-Q1", dueDate: "2026-03-31" },
  { id: "G-3", title: "Launch performance review cycle", owner: "Amara Diallo", progress: 92, status: "On Track", quarter: "2026-Q1", dueDate: "2026-02-28" },
  { id: "G-4", title: "Q1 OKR alignment workshop", owner: "Hana Saito", progress: 100, status: "Completed", quarter: "2026-Q1", dueDate: "2026-01-20" },
  { id: "G-5", title: "Migrate to new payroll system", owner: "Lucas Brenner", progress: 30, status: "At Risk", quarter: "2026-Q1", dueDate: "2026-03-15" },
  { id: "G-6", title: "Onboard 8 senior engineers", owner: "Maya Okonkwo", progress: 62, status: "On Track", quarter: "2026-Q1", dueDate: "2026-03-31" },
];

export const REVIEW_CYCLE = [
  { phase: "Self Assessment", complete: 38, total: 47, deadline: "Feb 8" },
  { phase: "Manager Review", complete: 22, total: 47, deadline: "Feb 18" },
  { phase: "Calibration", complete: 0, total: 7, deadline: "Feb 25" },
  { phase: "Delivery", complete: 0, total: 47, deadline: "Mar 5" },
];
