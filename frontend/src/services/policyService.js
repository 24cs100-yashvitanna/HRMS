import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";

export const policyService = {
  fetchPolicies: async () => {
    const response = await apiClient.get("/policies");
    return getApiList(response, "policies");
  },
  createPolicy: async (payload) => {
    const response = await apiClient.post("/policies", payload);
    return getApiItem(response, "policy");
  },
  updatePolicy: async (id, payload) => {
    const response = await apiClient.patch(`/policies/${id}`, payload);
    return getApiItem(response, "policy");
  },
  fetchPolicy: async (id) => {
    const response = await apiClient.get(`/policies/${id}`);
    return getApiItem(response, "policy");
  },
  previewPolicy: async (id) => {
    const response = await apiClient.get(`/policies/${id}/preview`, { responseType: "blob" });
    return response.data;
  },
  downloadPolicy: async (id) => {
    const response = await apiClient.get(`/policies/${id}/download`, { responseType: "blob" });
    return {
      blob: response.data,
      filename: getFilename(response.headers?.["content-disposition"]),
    };
  },
  archivePolicy: async (id) => {
    await apiClient.patch(`/policies/${id}/archive`);
  },
  deletePolicy: async (id) => {
    await apiClient.delete(`/policies/${id}`);
  },
};

const getFilename = (contentDisposition = "") => {
  const match = contentDisposition.match(/filename="([^"]+)"/i) || contentDisposition.match(/filename=([^;]+)/i);
  return match?.[1]?.trim();
};
