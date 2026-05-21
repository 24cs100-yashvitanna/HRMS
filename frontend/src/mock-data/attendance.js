import { EMPLOYEES } from "./employees";

const STATES = ["Present", "Present", "Present", "Present", "Present", "Late", "Remote", "Absent", "Leave"];

function rand(seed) { const x = Math.sin(seed) * 10000; return x - Math.floor(x); }

// Generate last 90 days attendance per employee
export const ATTENDANCE = (() => {
  const today = new Date();
  const records = [];
  EMPLOYEES.forEach((emp, ei) => {
    for (let d = 0; d < 90; d++) {
      const day = new Date(today);
      day.setDate(today.getDate() - d);
      const dow = day.getDay();
      if (dow === 0 || dow === 6) continue;
      const seed = ei * 200 + d;
      const r = rand(seed);
      const state = r > 0.92 ? "Absent" : r > 0.86 ? "Leave" : r > 0.78 ? "Late" : r > 0.62 ? "Remote" : "Present";
      const checkInH = state === "Late" ? 9 + Math.floor(rand(seed + 1) * 2) : 8 + Math.floor(rand(seed + 1) * 2);
      const checkInM = Math.floor(rand(seed + 2) * 60);
      const checkOutH = 17 + Math.floor(rand(seed + 3) * 3);
      const checkOutM = Math.floor(rand(seed + 4) * 60);
      const hours = (checkOutH - checkInH) + (checkOutM - checkInM) / 60;
      records.push({
        id: `${emp.id}-${d}`,
        employeeId: emp.id,
        employeeName: emp.name,
        avatar: emp.avatar,
        department: emp.department,
        date: day.toISOString().slice(0, 10),
        status: state,
        checkIn: state === "Absent" || state === "Leave" ? null : `${String(checkInH).padStart(2,'0')}:${String(checkInM).padStart(2,'0')}`,
        checkOut: state === "Absent" || state === "Leave" ? null : `${String(checkOutH).padStart(2,'0')}:${String(checkOutM).padStart(2,'0')}`,
        hours: state === "Absent" || state === "Leave" ? 0 : +hours.toFixed(1),
        overtime: hours > 9 ? +(hours - 9).toFixed(1) : 0,
      });
    }
  });
  return records;
})();

export const TODAY_ATTENDANCE_SUMMARY = (() => {
  const today = new Date().toISOString().slice(0, 10);
  const todayRecs = ATTENDANCE.filter(a => a.date === today);
  return {
    present: todayRecs.filter(r => r.status === "Present" || r.status === "Remote").length,
    late: todayRecs.filter(r => r.status === "Late").length,
    absent: todayRecs.filter(r => r.status === "Absent").length,
    onLeave: todayRecs.filter(r => r.status === "Leave").length,
    total: EMPLOYEES.length,
  };
})();

export const MONTHLY_ATTENDANCE_TREND = (() => {
  const months = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
  return months.map((m, i) => ({
    month: m,
    present: 88 + Math.floor(rand(i + 50) * 8),
    late: 4 + Math.floor(rand(i + 60) * 5),
    absent: 2 + Math.floor(rand(i + 70) * 4),
  }));
})();
