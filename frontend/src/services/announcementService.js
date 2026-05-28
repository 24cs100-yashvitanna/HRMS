import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";

export const announcementService = {
  fetchAnnouncements: async () => {
    const response = await apiClient.get("/announcements");
    return getApiList(response, "announcements");
  },
  createAnnouncement: async (payload) => {
    const response = await apiClient.post("/announcements", payload);
    return getApiItem(response, "announcement");
  },
  updateAnnouncement: async (id, payload) => {
    const response = await apiClient.put(`/announcements/${id}`, payload);
    return getApiItem(response, "announcement");
  },
  deleteAnnouncement: async (id) => {
    await apiClient.delete(`/announcements/${id}`);
  },
};
