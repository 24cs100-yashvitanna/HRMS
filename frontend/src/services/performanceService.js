import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const performanceService = {
  fetchPerformance: async () => {
    const response = await apiClient.get("/performance");
    return getApiItem(response, "performance");
  },
  submitManagerAssessment: async (reviewId, input) => {
    const response = await apiClient.patch(`/performance/reviews/${reviewId}/manager`, input);
    return getApiItem(response, "review");
  },
  saveManagerDraft: async (reviewId, input) => {
    const response = await apiClient.patch(`/performance/reviews/${reviewId}/draft`, input);
    return getApiItem(response, "review");
  },
  shareReview: async (reviewId) => {
    const response = await apiClient.patch(`/performance/reviews/${reviewId}/share`);
    return getApiItem(response, "review");
  },
  sendReminder: async (reviewId) => {
    const response = await apiClient.patch(`/performance/reviews/${reviewId}/reminder`);
    return getApiItem(response, "review");
  },
  fetchParameters: async () => {
    const response = await apiClient.get("/performance/parameters");
    return getApiItem(response, "parameters");
  },
  saveParameter: async (input, id) => {
    const response = id
      ? await apiClient.patch(`/performance/parameters/${id}`, input)
      : await apiClient.post("/performance/parameters", input);
    return getApiItem(response, "parameter");
  },
};
