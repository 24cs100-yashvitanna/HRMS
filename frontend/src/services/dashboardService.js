import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const dashboardService = {
  fetchDashboard: async () => {
    const response = await apiClient.get("/dashboard");
    return getApiItem(response, "dashboard");
  },
};
