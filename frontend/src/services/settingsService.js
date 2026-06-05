import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const settingsService = {
  fetchSettings: async () => {
    const response = await apiClient.get("/settings");
    return getApiItem(response, "settings");
  },
  updateSettings: async (input) => {
    const response = await apiClient.put("/settings", input);
    return getApiItem(response, "settings");
  },
};
