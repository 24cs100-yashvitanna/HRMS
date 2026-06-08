import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const attendanceService = {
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
