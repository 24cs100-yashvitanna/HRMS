import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";

const getFilename = (contentDisposition = "") => {
  const match = contentDisposition.match(/filename="([^"]+)"/i) || contentDisposition.match(/filename=([^;]+)/i);
  return match?.[1]?.trim();
};

export const employeeDocumentService = {
  fetchDocuments: async (employeeId) => {
    const response = await apiClient.get(`/employees/${employeeId}/documents`);
    return getApiList(response, "documents");
  },
  uploadDocument: async (employeeId, payload) => {
    const response = await apiClient.post(`/employees/${employeeId}/documents`, payload);
    return getApiItem(response, "document");
  },
  downloadDocument: async (employeeId, documentId) => {
    const response = await apiClient.get(`/employees/${employeeId}/documents/${documentId}/download`, { responseType: "blob" });
    return {
      blob: response.data,
      filename: getFilename(response.headers?.["content-disposition"]),
    };
  },
};
