import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const onboardingService = {
  fetchOnboarding: async () => {
    const response = await apiClient.get("/onboarding");
    return getApiItem(response, "onboarding");
  },
  updateTask: async (itemId, completed, note = "") => {
    const response = await apiClient.patch(`/onboarding/tasks/${itemId}`, { completed, note });
    return getApiItem(response, "task");
  },
};
