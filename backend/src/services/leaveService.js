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
    name: true,
    avatar: true,
    department: true,
  },
};

const includeApprover = {
  select: {
    name: true,
  },
};

const mapLeaveRequest = (request) => ({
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
});

const getLeaveRequests = async ({ role, employeeId }) => {
  const where = role === "admin" || role === "hr" ? {} : { employeeId };

  const leaveRequests = await prisma.leaveRequest.findMany({
    where,
    include: {
      employee: includeEmployee,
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
      employee: includeEmployee,
      approver: includeApprover,
    },
  });

  return mapLeaveRequest(request);
};

const changeLeaveStatus = async ({ requestId, employeeId, approverName, status, comment = "" }) => {
  const existing = await prisma.leaveRequest.findUnique({
    where: { id: requestId },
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

  const request = await prisma.leaveRequest.update({
    where: { id: requestId },
    data: {
      status,
      approverId: employeeId,
      decisionComment: comment.trim() || null,
      decidedAt: new Date(),
    },
    include: {
      employee: includeEmployee,
      approver: includeApprover,
    },
  });

  return mapLeaveRequest({
    ...request,
    approver: { name: approverName },
  });
};

const approveLeaveRequest = async ({ requestId, employeeId, approverName, comment }) => {
  return changeLeaveStatus({ requestId, employeeId, approverName, status: "Approved", comment });
};

const rejectLeaveRequest = async ({ requestId, employeeId, approverName, comment }) => {
  return changeLeaveStatus({ requestId, employeeId, approverName, status: "Rejected", comment });
};

module.exports = {
  getLeaveRequests,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
};