import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";

export const lifecycleService = {
  fetchLifecycle: async (type = "onboarding") => {
    const response = await apiClient.get("/lifecycle", { params: { type } });
    return getApiItem(response, "lifecycle");
  },
  fetchTemplates: async (type = "onboarding") => {
    const response = await apiClient.get("/lifecycle/templates", { params: { type } });
    return getApiList(response, "templates");
  },
  createTemplate: async (input) => {
    const response = await apiClient.post("/lifecycle/templates", input);
    return getApiItem(response, "template");
  },
  updateTemplate: async (id, input) => {
    const response = await apiClient.patch(`/lifecycle/templates/${id}`, input);
    return getApiItem(response, "template");
  },
  addTemplateTask: async (templateId, input) => {
    const response = await apiClient.post(`/lifecycle/templates/${templateId}/tasks`, input);
    return getApiItem(response, "task");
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
