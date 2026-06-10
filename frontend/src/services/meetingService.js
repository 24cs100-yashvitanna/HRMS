import { apiClient } from "@/services/apiClient";
import { getApiData, getApiItem, getApiList } from "@/services/apiResponse";

export const meetingService = {
  fetchMeetings: async (params = {}) => {
    const response = await apiClient.get("/meetings", { params });
    const data = getApiData(response);
    return {
      meetings: Array.isArray(data.meetings) ? data.meetings : [],
      summary: data.summary || {},
    };
  },
  fetchMeeting: async (id) => {
    const response = await apiClient.get(`/meetings/${id}`);
    return getApiItem(response, "meeting");
  },
  fetchOptions: async () => {
    const response = await apiClient.get("/meetings/options");
    return getApiItem(response, "options") || { employees: [], departments: [], teams: [] };
  },
  createMeeting: async (payload) => {
    const response = await apiClient.post("/meetings", payload);
    return getApiItem(response, "meeting");
  },
  updateMeeting: async (id, payload) => {
    const response = await apiClient.put(`/meetings/${id}`, payload);
    return getApiItem(response, "meeting");
  },
  cancelMeeting: async (id) => {
    const response = await apiClient.patch(`/meetings/${id}/cancel`);
    return getApiItem(response, "meeting");
  },
  fetchNotifications: async ({ unread = false, take = 20 } = {}) => {
    const response = await apiClient.get("/meetings/notifications", { params: { unread, take } });
    const data = getApiData(response);
    return {
      notifications: getApiList(response, "notifications"),
      unreadCount: Number(data.unreadCount || 0),
    };
  },
  markNotificationRead: async (id) => {
    await apiClient.patch(`/meetings/notifications/${id}/read`);
  },
  markAllNotificationsRead: async () => {
    await apiClient.patch("/meetings/notifications/read-all");
  },
};
