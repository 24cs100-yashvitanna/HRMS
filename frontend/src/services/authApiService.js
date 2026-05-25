import { apiClient } from "@/services/apiClient";

export const authApiService = {
  login: async ({ email, password }) => {
    const response = await apiClient.post("/auth/login", { email, password });
    return response.data.data;
  },
  getCurrentUser: async () => {
    const response = await apiClient.get("/auth/me");
    return response.data.data.employee;
  },
};
