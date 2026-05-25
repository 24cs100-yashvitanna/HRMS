import { apiClient } from "@/services/apiClient";
import { getApiData, getApiItem } from "@/services/apiResponse";

export const authApiService = {
  login: async ({ email, password }) => {
    const response = await apiClient.post("/auth/login", { email, password });
    return getApiData(response);
  },
  getCurrentUser: async () => {
    const response = await apiClient.get("/auth/me");
    return getApiItem(response, "employee");
  },
};
