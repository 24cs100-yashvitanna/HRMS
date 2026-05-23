import { LEAVE_BALANCES, LEAVE_REQUESTS, LEAVE_TREND, LEAVE_TYPES } from "@/mock-data";

export const leaveService = {
  getLeaveTypes: () => LEAVE_TYPES,
  getLeaveBalances: () => LEAVE_BALANCES,
  getLeaveRequests: () => LEAVE_REQUESTS,
  getLeaveTrend: () => LEAVE_TREND,
};
