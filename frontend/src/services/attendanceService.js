import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";
import { ATTENDANCE, TODAY_ATTENDANCE_SUMMARY, MONTHLY_ATTENDANCE_TREND } from "@/mock-data/attendance";

export const attendanceService = {
  getAttendanceRecords: () => ATTENDANCE,
  getTodaySummary: () => TODAY_ATTENDANCE_SUMMARY,
  getMonthlyTrend: () => MONTHLY_ATTENDANCE_TREND,
  getAttendanceHistory: async () => {
    const response = await apiClient.get("/attendance/history");
    return getApiItem(response, "attendance") || [];
  },
  checkIn: async () => {
    const response = await apiClient.post("/attendance/check-in");
    return getApiItem(response, "attendance");
  },
  checkOut: async () => {
    const response = await apiClient.post("/attendance/check-out");
    return getApiItem(response, "attendance");
  },
};
