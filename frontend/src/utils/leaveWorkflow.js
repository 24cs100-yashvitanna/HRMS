import { leaveService } from "@/services/leaveService";

const LEAVE_TYPES = leaveService.getLeaveTypes();

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const leaveTypeById = LEAVE_TYPES.reduce((acc, type) => {
  acc[type.id] = type;
  return acc;
}, {});

function addDays(date, days) {
  const cloned = new Date(date);
  cloned.setDate(cloned.getDate() + days);
  return cloned;
}

export function calculateLeaveDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diff = Math.floor((end.getTime() - start.getTime()) / ONE_DAY_MS);
  return Math.max(1, diff + 1);
}

export function buildApprovalChain(employeeId, employees) {
  const chain = [];
  const visited = new Set([employeeId]);
  let cursor = employees.find((employee) => employee.id === employeeId) || null;

  while (cursor?.reportingManagerId) {
    if (visited.has(cursor.reportingManagerId)) break;
    const manager = employees.find((employee) => employee.id === cursor.reportingManagerId);
    if (!manager) break;

    chain.push(manager.id);
    visited.add(manager.id);
    cursor = manager;
  }

  return chain;
}

export function resolveActorFromUser(user, employees) {
  if (!user) return null;

  if (user.employeeId) {
    const byId = employees.find((employee) => employee.id === user.employeeId);
    if (byId) return byId;
  }

  if (user.email) {
    const byEmail = employees.find((employee) => employee.email === user.email);
    if (byEmail) return byEmail;
  }

  if (user.name) {
    const byName = employees.find((employee) => employee.name === user.name);
    if (byName) return byName;
  }

  return null;
}

export function buildWorkflowRequest(rawRequest, employees, offset = 0) {
  const chain = buildApprovalChain(rawRequest.employeeId, employees);
  const submittedAt = rawRequest.appliedAt || new Date().toISOString().slice(0, 10);
  const timeline = [
    {
      action: "Submitted",
      byId: rawRequest.employeeId,
      byName: rawRequest.employeeName,
      comment: "Leave request submitted",
      at: submittedAt,
    },
  ];

  let status = rawRequest.status;
  let currentStage = 0;
  let pendingApproverId = chain[0] || null;
  let history = [];

  if (chain.length === 0) {
    status = "Approved";
    pendingApproverId = null;
    currentStage = 0;
    history = [
      {
        approverId: null,
        approverName: "Auto approved",
        decision: "Approved",
        comment: "No reporting manager in hierarchy",
        at: submittedAt,
      },
    ];
    timeline.push({
      action: "Auto approved",
      byId: null,
      byName: "System",
      comment: "No reporting manager in hierarchy",
      at: submittedAt,
    });
  } else if (status === "Approved") {
    currentStage = chain.length;
    pendingApproverId = null;
    history = chain.map((approverId, stageIndex) => {
      const approver = employees.find((employee) => employee.id === approverId);
      const date = addDays(new Date(submittedAt), stageIndex + 1 + offset).toISOString().slice(0, 10);
      timeline.push({
        action: `Approved · Stage ${stageIndex + 1}`,
        byId: approverId,
        byName: approver?.name || "Approver",
        comment: "Approved in workflow",
        at: date,
      });
      return {
        approverId,
        approverName: approver?.name || "Approver",
        decision: "Approved",
        comment: "Approved in workflow",
        at: date,
      };
    });
  } else if (status === "Rejected") {
    const rejectedById = chain[0];
    const rejectedBy = employees.find((employee) => employee.id === rejectedById);
    currentStage = 1;
    pendingApproverId = null;
    const rejectedDate = addDays(new Date(submittedAt), 1 + offset).toISOString().slice(0, 10);
    history = [
      {
        approverId: rejectedById,
        approverName: rejectedBy?.name || "Approver",
        decision: "Rejected",
        comment: "Need further clarification",
        at: rejectedDate,
      },
    ];
    timeline.push({
      action: "Rejected",
      byId: rejectedById,
      byName: rejectedBy?.name || "Approver",
      comment: "Need further clarification",
      at: rejectedDate,
    });
  }

  const leaveType = leaveTypeById[rawRequest.typeId] || LEAVE_TYPES[0];
  return {
    ...rawRequest,
    type: rawRequest.type || leaveType.name,
    typeColor: rawRequest.typeColor || leaveType.color,
    days: rawRequest.days || calculateLeaveDays(rawRequest.startDate, rawRequest.endDate),
    approvalPath: chain,
    currentStage,
    pendingApproverId,
    status,
    history,
    timeline,
    finalStatus: status,
  };
}

export function getApprovalStageLabel(request, employees) {
  const total = request.approvalPath?.length || 0;
  if (!total) return "No approver required";
  if (request.status === "Approved") return `Completed (${total}/${total})`;
  if (request.status === "Rejected") return `Rejected at stage ${Math.max(1, request.currentStage)}/${total}`;
  return `Stage ${request.currentStage + 1}/${total}`;
}

export function getPendingApproverName(request, employees) {
  if (!request.pendingApproverId) return "—";
  return employees.find((employee) => employee.id === request.pendingApproverId)?.name || "Unknown approver";
}
