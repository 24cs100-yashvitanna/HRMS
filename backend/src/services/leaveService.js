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

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatar: true,
  department: true,
  designation: true,
  reportingManagerId: true,
  reportingManager: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  },
};

const approverSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
};

const requestInclude = {
  employee: {
    select: employeeSelect,
  },
  approver: {
    select: approverSelect,
  },
};

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const getHistory = (request) => (Array.isArray(request.approvalHistory) ? request.approvalHistory : []);

const hasApprovalFrom = (request, stage) => getHistory(request).some((item) => (
  item.stage === stage && item.action === "approved"
));

const mapApprover = (employee, roleLabel) => employee ? ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
  role: roleLabel || normalizeRole(employee.role),
}) : null;

const loadApprovalDirectory = async () => {
  const people = await prisma.employee.findMany({
    where: {
      role: {
        in: ["admin", "hr"],
      },
    },
    select: approverSelect,
    orderBy: { id: "asc" },
  });

  return {
    admins: people.filter((employee) => normalizeRole(employee.role) === "admin"),
    hrs: people.filter((employee) => normalizeRole(employee.role) === "hr"),
  };
};

const getApprovalPlan = (employee, directory) => {
  const role = normalizeRole(employee?.role);

  if (role === "admin") {
    return {
      autoApproved: true,
      stages: [],
    };
  }

  if (role === "hr") {
    return {
      autoApproved: false,
      stages: [
        {
          stage: "admin",
          label: "Admin approval",
          pendingRole: "admin",
          approver: mapApprover(directory.admins[0], "admin"),
        },
      ],
    };
  }

  const manager = employee?.reportingManager || null;
  const managerRole = normalizeRole(manager?.role);
  const hrApprover = managerRole === "hr"
    ? mapApprover(manager, "hr")
    : mapApprover(directory.hrs[0], "hr");

  const stages = [];

  if (manager && managerRole !== "hr") {
    stages.push({
      stage: "manager",
      label: "Team lead approval",
      pendingRole: "manager",
      approver: mapApprover(manager, "manager"),
    });
  }

  stages.push({
    stage: "hr",
    label: "HR approval",
    pendingRole: "hr",
    approver: hrApprover,
  });

  return {
    autoApproved: false,
    stages,
  };
};

const getPendingApproval = (request, directory) => {
  if (request.status !== "Pending") {
    return {
      stage: "complete",
      pendingApproverId: null,
      pendingApproverName: null,
      pendingRole: null,
      pendingLabel: null,
      approvalFlow: getApprovalPlan(request.employee, directory).stages,
    };
  }

  const plan = getApprovalPlan(request.employee, directory);
  const nextStage = plan.stages.find((stage) => !hasApprovalFrom(request, stage.stage));

  if (!nextStage) {
    return {
      stage: "complete",
      pendingApproverId: null,
      pendingApproverName: null,
      pendingRole: null,
      pendingLabel: null,
      approvalFlow: plan.stages,
    };
  }

  return {
    stage: nextStage.stage,
    pendingApproverId: nextStage.approver?.id || null,
    pendingApproverName: nextStage.approver?.name || nextStage.label,
    pendingRole: nextStage.pendingRole,
    pendingLabel: nextStage.label,
    approvalFlow: plan.stages,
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

const mapLeaveRequest = (request, directory) => {
  const pending = getPendingApproval(request, directory);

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
        ...(teamIds.length ? [{ employeeId: { in: teamIds }, status: "Pending" }] : []),
      ],
    };
  }

  const [leaveRequests, directory] = await Promise.all([
    prisma.leaveRequest.findMany({
      where,
      include: requestInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
    loadApprovalDirectory(),
  ]);

  return leaveRequests
    .map((request) => mapLeaveRequest(request, directory))
    .filter((request) => {
      if (isPeopleRole(role)) return true;
      if (Number(request.employeeId) === Number(employeeId)) return true;
      return Number(request.pendingApproverId) === Number(employeeId);
    });
};

const createLeaveRequest = async ({ employeeId, type, startDate, endDate, reason }) => {
  const [employee, directory] = await Promise.all([
    prisma.employee.findUnique({
      where: { id: employeeId },
      select: employeeSelect,
    }),
    loadApprovalDirectory(),
  ]);

  if (!employee) {
    const error = new Error("Employee not found");
    error.statusCode = 404;
    throw error;
  }

  const days = calculateLeaveDays(startDate, endDate);
  const now = new Date();
  const plan = getApprovalPlan(employee, directory);
  const submitted = historyEntry({
    action: "submitted",
    stage: "request",
    actor: employee,
    comment: reason,
    at: now,
  });
  const isAutoApproved = plan.autoApproved;
  const autoApproved = isAutoApproved ? historyEntry({
    action: "approved",
    stage: "admin_auto",
    actor: employee,
    comment: "Admin leave auto-approved",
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
      status: isAutoApproved ? "Approved" : "Pending",
      approverId: isAutoApproved ? employee.id : null,
      decidedAt: isAutoApproved ? now : null,
      decisionComment: isAutoApproved ? "Admin leave auto-approved" : null,
      approvalHistory: [submitted, ...(autoApproved ? [autoApproved] : [])],
    },
    include: requestInclude,
  });

  return mapLeaveRequest(request, directory);
};

const ensureCanActOnStage = ({ actor, request, pending }) => {
  const actorRole = normalizeRole(actor.role);

  if (Number(actor.id) === Number(request.employeeId)) {
    const error = new Error("You cannot approve or reject your own leave request");
    error.statusCode = 403;
    throw error;
  }

  if (!pending.pendingApproverId) {
    const error = new Error("No pending approver is available for this leave request");
    error.statusCode = 422;
    throw error;
  }

  const actorIsPendingApprover = Number(actor.id) === Number(pending.pendingApproverId);
  const actorIsAdmin = actorRole === "admin";
  const actorIsHr = actorRole === "hr";

  if (pending.pendingRole === "admin" && actorIsAdmin) return;
  if (pending.pendingRole === "hr" && actorIsHr && actorIsPendingApprover) return;
  if (pending.pendingRole === "manager" && actorIsPendingApprover) return;

  const error = new Error("You do not have permission to update this approval stage");
  error.statusCode = 403;
  throw error;
};

const changeLeaveStatus = async ({ requestId, actor, status, comment = "" }) => {
  const [existing, directory] = await Promise.all([
    prisma.leaveRequest.findUnique({
      where: { id: requestId },
      include: requestInclude,
    }),
    loadApprovalDirectory(),
  ]);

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

  const pending = getPendingApproval(existing, directory);
  ensureCanActOnStage({ actor, request: existing, pending });

  const history = getHistory(existing);
  const action = status === "Rejected" ? "rejected" : "approved";
  const nextHistory = [
    ...history,
    historyEntry({
      action,
      stage: pending.stage,
      actor,
      comment: comment || status,
    }),
  ];

  const simulated = {
    ...existing,
    approvalHistory: nextHistory,
  };
  const nextPending = getPendingApproval(simulated, directory);
  const finalStatus = status === "Rejected" ? "Rejected" : (nextPending.stage === "complete" ? "Approved" : "Pending");
  const finalDecision = finalStatus !== "Pending";
  const decisionComment = [
    existing.decisionComment,
    `${actor.name}: ${String(comment || status).trim()}`,
  ].filter(Boolean).join("\n");

  const request = await prisma.leaveRequest.update({
    where: { id: requestId },
    data: {
      status: finalStatus,
      approverId: actor.id,
      decisionComment,
      decidedAt: finalDecision ? new Date() : null,
      approvalHistory: nextHistory,
    },
    include: requestInclude,
  });

  return mapLeaveRequest(request, directory);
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
