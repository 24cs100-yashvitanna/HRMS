import { EMPLOYEES } from "./employees";

export const LEAVE_TYPES = [
  { id: "annual", name: "Annual Leave", color: "#3a5742", total: 24 },
  { id: "sick", name: "Sick Leave", color: "#c25a3a", total: 12 },
  { id: "personal", name: "Personal", color: "#7a8a3a", total: 6 },
  { id: "parental", name: "Parental", color: "#4a6d8c", total: 90 },
  { id: "unpaid", name: "Unpaid", color: "#9a6b3a", total: 0 },
];

export const LEAVE_BALANCES = LEAVE_TYPES.map(lt => ({
  ...lt,
  used: lt.id === "annual" ? 11 : lt.id === "sick" ? 3 : lt.id === "personal" ? 2 : 0,
  pending: lt.id === "annual" ? 2 : 0,
}));

function rand(s) { const x = Math.sin(s) * 10000; return x - Math.floor(x); }

const STATUSES = ["Pending", "Approved", "Approved", "Approved", "Rejected"];
const REASONS = ["Family vacation", "Medical appointment", "Personal time", "Wedding ceremony", "Sick — flu", "Bereavement", "Annual trip", "Conference attendance"];

export const LEAVE_REQUESTS = Array.from({ length: 28 }).map((_, i) => {
  const emp = EMPLOYEES[i % EMPLOYEES.length];
  const type = LEAVE_TYPES[Math.floor(rand(i + 11) * (LEAVE_TYPES.length - 1))];
  const status = STATUSES[Math.floor(rand(i + 5) * STATUSES.length)];
  const start = new Date();
  start.setDate(start.getDate() + Math.floor(rand(i + 7) * 60 - 30));
  const days = 1 + Math.floor(rand(i + 9) * 6);
  const end = new Date(start);
  end.setDate(start.getDate() + days);
  return {
    id: `LV-${2000 + i}`,
    employeeId: emp.id,
    employeeName: emp.name,
    avatar: emp.avatar,
    department: emp.department,
    type: type.name,
    typeId: type.id,
    typeColor: type.color,
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    days,
    reason: REASONS[Math.floor(rand(i + 13) * REASONS.length)],
    status,
    appliedAt: new Date(Date.now() - Math.floor(rand(i + 15) * 14) * 86400000).toISOString().slice(0, 10),
  };
});

export const LEAVE_TREND = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"].map((m, i) => ({
  month: m,
  annual: 12 + Math.floor(rand(i + 30) * 8),
  sick: 4 + Math.floor(rand(i + 31) * 6),
  personal: 2 + Math.floor(rand(i + 32) * 4),
}));
