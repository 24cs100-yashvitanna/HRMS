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

const includeEmployee = {
  select: {
    id: true,
    name: true,
    avatar: true,
    department: true,
    reportingManagerId: true,
  },
};

const includeApprover = {
  select: {
    id: true,
    name: true,
  },
};

const includeEmployeeWithManager = {
  select: {
    ...includeEmployee.select,
    reportingManager: {
      select: {
        id: true,
        name: true,
      },
    },
  },
};

const isPeopleRole = (role) => role === "admin" || role === "hr";

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const getPendingApproval = (request) => {
  if (request.status !== "Pending") {
    return {
      stage: "complete",
      pendingApproverId: null,
      pendingApproverName: null,
      pendingRole: null,
    };
  }

  if (request.employee?.reportingManagerId && !request.approverId) {
    return {
      stage: "manager",
      pendingApproverId: request.employee.reportingManagerId,
      pendingApproverName: request.employee.reportingManager?.name || null,
      pendingRole: "manager",
    };
  }

  return {
    stage: "hr",
    pendingApproverId: null,
    pendingApproverName: "HR / Admin",
    pendingRole: "people",
  };
};

const mapLeaveRequest = (request) => {
  const pending = getPendingApproval(request);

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
  };
};

const getLeaveRequests = async ({ role, employeeId }) => {
  let where = {};

  if (!isPeopleRole(role)) {
    const employees = await prisma.employee.findMany({
      select: {
        id: true,
        reportingManagerId: true,
      },
    });
    const teamIds = getTeamIds(employees, employeeId);
    where = {
      OR: [
        { employeeId },
        ...(teamIds.length ? [{ employeeId: { in: teamIds }, status: "Pending", approverId: null }] : []),
      ],
    };
  }

  const leaveRequests = await prisma.leaveRequest.findMany({
    where,
    include: {
      employee: includeEmployeeWithManager,
      approver: includeApprover,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  return leaveRequests.map(mapLeaveRequest);
};

const createLeaveRequest = async ({ employeeId, type, startDate, endDate, reason }) => {
  const days = calculateLeaveDays(startDate, endDate);

  const request = await prisma.leaveRequest.create({
    data: {
      employeeId,
      type: type.trim(),
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      days,
      reason: reason.trim(),
    },
    include: {
      employee: includeEmployeeWithManager,
      approver: includeApprover,
    },
  });

  return mapLeaveRequest(request);
};

const changeLeaveStatus = async ({ requestId, actor, status, comment = "" }) => {
  const existing = await prisma.leaveRequest.findUnique({
    where: { id: requestId },
    include: {
      employee: includeEmployeeWithManager,
      approver: includeApprover,
    },
  });

  if (!existing) {
    const error = new Error("Leave request not found");
    error.statusCode = 404;
    throw error;
  }

  if (existing.status !== "Pending") {
    const error = new Error("Leave request is no longer pending");
    error.statusCode = 409;
    throw error;
  }

  const pending = getPendingApproval(existing);
  const actorIsPeople = isPeopleRole(actor.role);
  const actorIsPendingManager = pending.pendingApproverId === actor.id;

  if (!actorIsPeople && !actorIsPendingManager) {
    const error = new Error("You do not have permission to update this leave request");
    error.statusCode = 403;
    throw error;
  }

  const isManagerApprovalStep = status === "Approved" && pending.stage === "manager" && actorIsPendingManager && !actorIsPeople;
  const nextStatus = isManagerApprovalStep ? "Pending" : status;
  const decisionComment = [
    existing.decisionComment,
    `${actor.name}: ${comment.trim() || status}`,
  ].filter(Boolean).join("\n");

  const request = await prisma.leaveRequest.update({
    where: { id: requestId },
    data: {
      status: nextStatus,
      approverId: actor.id,
      decisionComment,
      decidedAt: isManagerApprovalStep ? null : new Date(),
    },
    include: {
      employee: includeEmployeeWithManager,
      approver: includeApprover,
    },
  });

  return mapLeaveRequest(request);
};

const approveLeaveRequest = async ({ requestId, actor, comment }) => {
  return changeLeaveStatus({ requestId, actor, status: "Approved", comment });
};

const rejectLeaveRequest = async ({ requestId, actor, comment }) => {
  return changeLeaveStatus({ requestId, actor, status: "Rejected", comment });
};

module.exports = {
  getLeaveRequests,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
};
