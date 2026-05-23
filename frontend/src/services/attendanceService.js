import { ATTENDANCE, MONTHLY_ATTENDANCE_TREND, TODAY_ATTENDANCE_SUMMARY } from "@/mock-data";

export const attendanceService = {
  getAttendanceRecords: () => ATTENDANCE,
  getTodaySummary: () => TODAY_ATTENDANCE_SUMMARY,
  getMonthlyTrend: () => MONTHLY_ATTENDANCE_TREND,
};
