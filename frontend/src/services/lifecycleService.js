import { apiClient } from "@/services/apiClient";
import { getApiItem } from "@/services/apiResponse";

export const lifecycleService = {
  fetchLifecycle: async (type = "onboarding") => {
    const response = await apiClient.get("/lifecycle", { params: { type } });
    return getApiItem(response, "lifecycle");
  },
  fetchDefaultChecklist: async (type = "onboarding") => {
    const response = await apiClient.get("/lifecycle/default-checklist", { params: { type } });
    return getApiItem(response, "checklist");
  },
  addDefaultChecklistItem: async (input) => {
    const response = await apiClient.post("/lifecycle/default-checklist/items", input);
    return getApiItem(response, "item");
  },
  updateDefaultChecklistItem: async (id, input) => {
    const response = await apiClient.patch(`/lifecycle/default-checklist/items/${id}`, input);
    return getApiItem(response, "item");
  },
  deleteDefaultChecklistItem: async (id, type = "onboarding") => {
    const response = await apiClient.delete(`/lifecycle/default-checklist/items/${id}`, { params: { type } });
    return getApiItem(response, "item");
  },
  assignProcess: async (input) => {
    const response = await apiClient.post("/lifecycle/processes", input);
    return getApiItem(response, "process");
  },
  updateTask: async (taskId, input) => {
    const response = await apiClient.patch(`/lifecycle/tasks/${taskId}`, input);
    return getApiItem(response, "task");
  },
  uploadTaskDocument: async (taskId, payload) => {
    const response = await apiClient.post(`/lifecycle/tasks/${taskId}/document`, payload);
    return getApiItem(response, "task");
  },
  downloadTaskDocument: async (taskId) => {
    const response = await apiClient.get(`/lifecycle/tasks/${taskId}/document/download`, { responseType: "blob" });
    return response.data;
  },
};
