import { create } from "zustand";
import { persist } from "zustand/middleware";

import { leaveService } from "@/services/leaveService";
import { buildWorkflowRequest, calculateLeaveDays, buildApprovalChain } from "@/utils/leaveWorkflow";

function nowIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export const useLeaveWorkflowStore = create(
  persist(
    (set, get) => ({
      requests: [],
      hydrateFromHierarchy: (employees) => {
        const current = get().requests;
        if (!employees?.length) return;

        if (!current.length) {
          set({ requests: leaveService.getLeaveRequests().map((request, index) => buildWorkflowRequest(request, employees, index)) });
          return;
        }

        const needsUpgrade = current.some((request) => !Array.isArray(request.approvalPath) || !Array.isArray(request.timeline));
        if (needsUpgrade) {
          set({ requests: current.map((request, index) => buildWorkflowRequest(request, employees, index)) });
        }
      },
      submitLeaveRequest: ({ employee, type, startDate, endDate, reason, employees }) => {
        if (!employee) return null;
        const chain = buildApprovalChain(employee.id, employees);
        const id = `LV-${Date.now().toString().slice(-7)}`;
        const days = calculateLeaveDays(startDate, endDate);
        const status = chain.length ? "Pending" : "Approved";
        const submittedAt = nowIsoDate();

        const created = buildWorkflowRequest({
          id,
          employeeId: employee.id,
          employeeName: employee.name,
          avatar: employee.avatar,
          department: employee.department,
          typeId: type,
          startDate,
          endDate,
          days,
          reason,
          appliedAt: submittedAt,
          status,
        }, employees);

        set((state) => ({ requests: [created, ...state.requests] }));
        return created;
      },
      approveLeaveRequest: ({ requestId, actor, comment = "" }) => {
        if (!requestId || !actor?.id) return null;
        let updatedRequest = null;

        set((state) => ({
          requests: state.requests.map((request) => {
            if (request.id !== requestId) return request;
            if (request.status !== "Pending") return request;
            if (request.pendingApproverId !== actor.id) return request;

            const totalStages = request.approvalPath.length;
            const nextStage = request.currentStage + 1;
            const completed = nextStage >= totalStages;
            const decisionDate = nowIsoDate();

            updatedRequest = {
              ...request,
              currentStage: nextStage,
              pendingApproverId: completed ? null : request.approvalPath[nextStage],
              status: completed ? "Approved" : "Pending",
              finalStatus: completed ? "Approved" : "Pending",
              history: [
                ...request.history,
                {
                  approverId: actor.id,
                  approverName: actor.name,
                  decision: "Approved",
                  comment: comment || "Approved",
                  at: decisionDate,
                },
              ],
              timeline: [
                ...request.timeline,
                {
                  action: completed ? "Final approval" : `Approved · Stage ${nextStage}`,
                  byId: actor.id,
                  byName: actor.name,
                  comment: comment || "Approved",
                  at: decisionDate,
                },
              ],
            };

            return updatedRequest;
          }),
        }));

        return updatedRequest;
      },
      rejectLeaveRequest: ({ requestId, actor, comment = "" }) => {
        if (!requestId || !actor?.id) return null;
        let updatedRequest = null;

        set((state) => ({
          requests: state.requests.map((request) => {
            if (request.id !== requestId) return request;
            if (request.status !== "Pending") return request;
            if (request.pendingApproverId !== actor.id) return request;

            const decisionDate = nowIsoDate();
            updatedRequest = {
              ...request,
              pendingApproverId: null,
              status: "Rejected",
              finalStatus: "Rejected",
              history: [
                ...request.history,
                {
                  approverId: actor.id,
                  approverName: actor.name,
                  decision: "Rejected",
                  comment: comment || "Rejected",
                  at: decisionDate,
                },
              ],
              timeline: [
                ...request.timeline,
                {
                  action: "Rejected",
                  byId: actor.id,
                  byName: actor.name,
                  comment: comment || "Rejected",
                  at: decisionDate,
                },
              ],
            };

            return updatedRequest;
          }),
        }));

        return updatedRequest;
      },
    }),
    { name: "futurrizon-leave-workflow" }
  )
);
