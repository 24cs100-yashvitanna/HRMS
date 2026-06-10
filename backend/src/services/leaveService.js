const prisma = require("../database/prisma");

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const toDateKey = (date) => date.toISOString().slice(0, 10);

const calculateLeaveDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 1;
  }

  return Math.max(1, Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY) + 1);
};

const normalizeRole = (role) => String(role || "employee").trim().toLowerCase();
const isPeopleRole = (role) => ["admin", "hr"].includes(normalizeRole(role));
const isHrBoundary = (employee) => normalizeRole(employee?.role) === "hr";

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatar: true,
  department: true,
  designation: true,
  reportingManagerId: true,
};

const approverSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  reportingManagerId: true,
};

const requestInclude = {
  employee: {
    select: employeeSelect,
  },
  approver: {
    select: approverSelect,
  },
  pendingApprover: {
    select: approverSelect,
  },
};

const getHistory = (request) => (
  Array.isArray(request.approvalHistory) ? request.approvalHistory : []
);

const getChain = (request) => (
  Array.isArray(request.approvalChain)
    ? request.approvalChain.map(Number).filter((id) => Number.isInteger(id) && id > 0)
    : []
);

const loadHierarchyDirectory = async (client = prisma) => {
  const employees = await client.employee.findMany({
    select: approverSelect,
    orderBy: { id: "asc" },
  });

  return {
    employees,
    byId: new Map(employees.map((employee) => [employee.id, employee])),
  };
};

const buildApprovalChain = (employee, directory) => {
  if (!employee?.reportingManagerId) return [];

  const directManager = directory.byId.get(Number(employee.reportingManagerId));
  if (!directManager) return [];

  // HR requesters require only their own direct reporting manager.
  if (isHrBoundary(employee)) {
    return [directManager.id];
  }

  const ancestry = [];
  const visited = new Set([Number(employee.id)]);
  let cursor = directManager;
  let reachedHrBoundary = false;

  while (cursor && !visited.has(cursor.id)) {
    ancestry.push(cursor.id);
    visited.add(cursor.id);

    if (isHrBoundary(cursor)) {
      reachedHrBoundary = true;
      break;
    }

    cursor = cursor.reportingManagerId
      ? directory.byId.get(Number(cursor.reportingManagerId))
      : null;
  }

  // Outside an HR hierarchy, only the direct reporting manager approves.
  return reachedHrBoundary ? ancestry : ancestry.slice(0, 1);
};

const mapApprover = (employee) => employee ? ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
}) : null;

const getApprovalState = (request, directory) => {
  const chain = getChain(request);
  const flow = chain.map((employeeId, index) => ({
    stage: `approval_${index + 1}`,
    label: `Approval ${index + 1} of ${chain.length}`,
    approver: mapApprover(directory.byId.get(employeeId)),
  }));

  if (request.status !== "Pending") {
    return {
      stage: "complete",
      pendingApproverId: null,
      pendingApproverName: null,
      pendingRole: null,
      pendingLabel: null,
      approvalFlow: flow,
    };
  }

  const index = Number(request.currentApprovalIndex || 0);
  const pendingApproverId = Number(request.pendingApproverId || chain[index]) || null;
  const pendingApprover = pendingApproverId ? directory.byId.get(pendingApproverId) : null;

  return {
    stage: pendingApproverId ? `approval_${index + 1}` : "complete",
    pendingApproverId,
    pendingApproverName: pendingApprover?.name || null,
    pendingRole: null,
    pendingLabel: pendingApproverId ? `Approval ${index + 1} of ${chain.length}` : null,
    approvalFlow: flow,
  };
};

const historyEntry = ({ action, stage, actor, comment = "", at = new Date() }) => ({
  action,
  stage,
  actorId: actor?.id || null,
  actorName: actor?.name || "System",
  actorRole: normalizeRole(actor?.role || "system"),
  comment: String(comment || "").trim(),
  at: at.toISOString(),
});

const initializeApprovalChain = async (request, directory, client = prisma) => {
  if (request.status !== "Pending" || getChain(request).length || request.pendingApproverId) {
    return request;
  }

  const chain = buildApprovalChain(request.employee, directory);

  if (!chain.length) {
    return client.leaveRequest.update({
      where: { id: request.id },
      data: {
        status: "Approved",
        decidedAt: new Date(),
        decisionComment: "No reporting manager in approval hierarchy",
        approvalChain: [],
        currentApprovalIndex: 0,
        pendingApproverId: null,
      },
      include: requestInclude,
    });
  }

  return client.leaveRequest.update({
    where: { id: request.id },
    data: {
      approvalChain: chain,
      currentApprovalIndex: 0,
      pendingApproverId: chain[0],
    },
    include: requestInclude,
  });
};

const initializeLegacyPendingRequests = async (directory) => {
  const requests = await prisma.leaveRequest.findMany({
    where: {
      status: "Pending",
      pendingApproverId: null,
    },
    include: requestInclude,
  });

  for (const request of requests) {
    await initializeApprovalChain(request, directory);
  }
};

const mapLeaveRequest = (request, directory) => {
  const pending = getApprovalState(request, directory);

  return {
    id: request.id,
    employeeId: request.employeeId,
    employeeName: request.employee?.name || "Employee",
    avatar: request.employee?.avatar || null,
    department: request.employee?.department || null,
    type: request.type,
    startDate: toDateKey(request.startDate),
    endDate: toDateKey(request.endDate),
    days: request.days,
    reason: request.reason,
    status: request.status,
    approverId: request.approverId,
    approverName: request.approver?.name || null,
    decisionComment: request.decisionComment,
    decidedAt: request.decidedAt ? request.decidedAt.toISOString() : null,
    createdAt: request.createdAt.toISOString(),
    updatedAt: request.updatedAt.toISOString(),
    approvalStage: pending.stage,
    pendingApproverId: pending.pendingApproverId,
    pendingApproverName: pending.pendingApproverName,
    pendingRole: pending.pendingRole,
    pendingLabel: pending.pendingLabel,
    approvalFlow: pending.approvalFlow,
    approvalHistory: getHistory(request),
  };
};

const getLeaveRequests = async ({ role, employeeId }) => {
  const directory = await loadHierarchyDirectory();
  await initializeLegacyPendingRequests(directory);

  const where = isPeopleRole(role)
    ? {}
    : {
        OR: [
          { employeeId },
          { pendingApproverId: employeeId, status: "Pending" },
        ],
      };

  const leaveRequests = await prisma.leaveRequest.findMany({
    where,
    include: requestInclude,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  return leaveRequests.map((request) => mapLeaveRequest(request, directory));
};

const createLeaveRequest = async ({ employeeId, type, startDate, endDate, reason }) => {
  const [employee, directory] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: employeeId },
      select: employeeSelect,
    }),
    loadHierarchyDirectory(),
  ]);

  if (!employee) {
    const error = new Error("Employee not found");
    error.statusCode = 404;
    throw error;
  }

  const days = calculateLeaveDays(startDate, endDate);
  const now = new Date();
  const chain = buildApprovalChain(employee, directory);
  const autoApproved = chain.length === 0;
  const submitted = historyEntry({
    action: "submitted",
    stage: "request",
    actor: employee,
    comment: reason,
    at: now,
  });
  const automaticDecision = autoApproved ? historyEntry({
    action: "approved",
    stage: "automatic",
    actor: null,
    comment: "No reporting manager in approval hierarchy",
    at: now,
  }) : null;

  const request = await prisma.leaveRequest.create({
    data: {
      employeeId,
      type: type.trim(),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      days,
      reason: reason.trim(),
      status: autoApproved ? "Approved" : "Pending",
      approverId: null,
      pendingApproverId: chain[0] || null,
      approvalChain: chain,
      currentApprovalIndex: 0,
      decidedAt: autoApproved ? now : null,
      decisionComment: autoApproved ? "No reporting manager in approval hierarchy" : null,
      approvalHistory: [submitted, ...(automaticDecision ? [automaticDecision] : [])],
    },
    include: requestInclude,
  });

  return mapLeaveRequest(request, directory);
};

const changeLeaveStatus = async ({ requestId, actor, status, comment = "" }) => {
  return prisma.$transaction(async (transaction) => {
    const directory = await loadHierarchyDirectory(transaction);
    let existing = await transaction.leaveRequest.findUnique({
      where: { id: requestId },
      include: requestInclude,
    });

    if (!existing) {
      const error = new Error("Leave request not found");
      error.statusCode = 404;
      throw error;
    }

    existing = await initializeApprovalChain(existing, directory, transaction);

    if (existing.status !== "Pending") {
      const error = new Error("Leave request is no longer pending");
      error.statusCode = 409;
      throw error;
    }

    if (Number(existing.employeeId) === Number(actor.id)) {
      const error = new Error("You cannot approve or reject your own leave request");
      error.statusCode = 403;
      throw error;
    }

    if (Number(existing.pendingApproverId) !== Number(actor.id)) {
      const error = new Error("You do not have permission to update this approval step");
      error.statusCode = 403;
      throw error;
    }

    const chain = getChain(existing);
    const currentIndex = Number(existing.currentApprovalIndex || 0);
    const action = status === "Rejected" ? "rejected" : "approved";
    const nextHistory = [
      ...getHistory(existing),
      historyEntry({
        action,
        stage: `approval_${currentIndex + 1}`,
        actor,
        comment: comment || status,
      }),
    ];
    const rejected = status === "Rejected";
    const nextIndex = currentIndex + 1;
    const completed = rejected || nextIndex >= chain.length;
    const finalStatus = rejected ? "Rejected" : completed ? "Approved" : "Pending";
    const nextApproverId = completed ? null : chain[nextIndex];
    const decisionComment = [
      existing.decisionComment,
      `${actor.name}: ${String(comment || status).trim()}`,
    ].filter(Boolean).join("\n");

    const updated = await transaction.leaveRequest.updateMany({
      where: {
        id: requestId,
        status: "Pending",
        currentApprovalIndex: currentIndex,
        pendingApproverId: actor.id,
      },
      data: {
        status: finalStatus,
        approverId: actor.id,
        pendingApproverId: nextApproverId,
        currentApprovalIndex: completed ? currentIndex : nextIndex,
        decisionComment,
        decidedAt: completed ? new Date() : null,
        approvalHistory: nextHistory,
      },
    });

    if (updated.count !== 1) {
      const error = new Error("Leave request was already updated");
      error.statusCode = 409;
      throw error;
    }

    const request = await transaction.leaveRequest.findUnique({
      where: { id: requestId },
      include: requestInclude,
    });

    return mapLeaveRequest(request, directory);
  });
};

const approveLeaveRequest = async ({ requestId, actor, comment }) => (
  changeLeaveStatus({ requestId, actor, status: "Approved", comment })
);

const rejectLeaveRequest = async ({ requestId, actor, comment }) => (
  changeLeaveStatus({ requestId, actor, status: "Rejected", comment })
);

module.exports = {
  getLeaveRequests,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
};
