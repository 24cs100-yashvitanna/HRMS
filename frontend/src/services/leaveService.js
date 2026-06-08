import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";

const LEAVE_TYPES = [
  { id: "annual", name: "Annual Leave", color: "#315c45" },
  { id: "sick", name: "Sick Leave", color: "#d97706" },
  { id: "casual", name: "Casual Leave", color: "#2563eb" },
  { id: "unpaid", name: "Unpaid Leave", color: "#64748b" },
];

export const leaveService = {
  getLeaveTypes: () => LEAVE_TYPES,
  getLeaveRequests: () => [],
  fetchLeaveRequests: async () => {
    const response = await apiClient.get("/leaves");
    return getApiList(response, "leaveRequests");
  },
  createLeaveRequest: async (input) => {
    const response = await apiClient.post("/leaves", input);
    return getApiItem(response, "leaveRequest");
  },
  approveLeaveRequest: async (id, comment = "") => {
    const response = await apiClient.patch(`/leaves/${id}/approve`, { comment });
    return getApiItem(response, "leaveRequest");
  },
  rejectLeaveRequest: async (id, comment = "") => {
    const response = await apiClient.patch(`/leaves/${id}/reject`, { comment });
    return getApiItem(response, "leaveRequest");
  },
};
