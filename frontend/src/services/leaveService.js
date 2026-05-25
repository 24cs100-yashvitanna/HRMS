import { apiClient } from "@/services/apiClient";
import { getApiItem, getApiList } from "@/services/apiResponse";
import { LEAVE_TYPES, LEAVE_BALANCES, LEAVE_REQUESTS, LEAVE_TREND } from "@/mock-data";

export const leaveService = {
  getLeaveTypes: () => LEAVE_TYPES,
  getLeaveBalances: () => LEAVE_BALANCES,
  getLeaveRequests: () => LEAVE_REQUESTS,
  getLeaveTrend: () => LEAVE_TREND,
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
