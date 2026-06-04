import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const performanceService = {
  fetchPerformance: async (cycleId) => {
    const response = await apiClient.get("/performance", { params: cycleId ? { cycleId } : {} });
    return getApiItem(response, "performance");
  },
  createCycle: async (input) => {
    const response = await apiClient.post("/performance/cycles", input);
    return getApiItem(response, "cycle");
  },
  updateCycle: async (id, input) => {
    const response = await apiClient.patch(`/performance/cycles/${id}`, input);
    return getApiItem(response, "cycle");
  },
  submitSelfAssessment: async (reviewId, input) => {
    const response = await apiClient.patch(`/performance/reviews/${reviewId}/self`, input);
    return getApiItem(response, "review");
  },
  submitManagerAssessment: async (reviewId, input) => {
    const response = await apiClient.patch(`/performance/reviews/${reviewId}/manager`, input);
    return getApiItem(response, "review");
  },
};
