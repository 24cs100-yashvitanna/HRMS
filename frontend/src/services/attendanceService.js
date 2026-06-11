import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const attendanceService = {
  getAttendanceHistory: async () => {
    const response = await apiClient.get("/attendance/history");
    return getApiItem(response, "attendance") || [];
  },
  checkIn: async (location) => {
    const response = await apiClient.post("/attendance/check-in", location);
    return {
      attendance: getApiItem(response, "attendance"),
      message: response?.data?.message,
    };
  },
  checkOut: async (location) => {
    const response = await apiClient.post("/attendance/check-out", location);
    return {
      attendance: getApiItem(response, "attendance"),
      message: response?.data?.message,
    };
  },
};
