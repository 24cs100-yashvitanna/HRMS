const bcrypt = require("bcrypt");
const crypto = require("crypto");

const prisma = require("../database/prisma");
const accountTokenService = require("./accountTokenService");
const { PASSWORD_POLICY_MESSAGE, validatePasswordPolicy } = require("../utils/validation");

const SALT_ROUNDS = 10;
const INVITE_EMAIL_FAILURE_MESSAGE = "Employee was not created because invite email could not be sent.";

const generatePlaceholderPassword = () => crypto.randomBytes(48).toString("base64url");

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  phone: true,
  designation: true,
  avatar: true,
  joiningDate: true,
  lastWorkingDate: true,
  exitDate: true,
  exitReason: true,
  status: true,
  departmentId: true,
  designationId: true,
  reportingManagerId: true,
  createdAt: true,
  orgDepartment: {
    select: {
      id: true,
      name: true,
    },
  },
  jobDesignation: {
    select: {
      id: true,
      name: true,
      isManager: true,
    },
  },
  reportingManager: {
    select: {
      id: true,
      name: true,
    },
  },
  compensations: {
    orderBy: { effectiveFrom: "desc" },
    take: 1,
  },
  _count: {
    select: {
      directReports: true,
    },
  },
};

const optionalString = (value) => {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return value.trim();
};

const optionalDate = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return new Date(value);
};

const optionalId = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return Number(value);
};

const optionalMoney = (value) => {
  if (value === undefined || value === null || value === "") return undefined;
  return Number(value);
};

const ensureReferenceExists = async ({ departmentId, designationId, reportingManagerId }) => {
  if (departmentId) {
    const department = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!department) {
      const error = new Error("Department not found");
      error.statusCode = 400;
      throw error;
    }
  }

  if (designationId) {
    const designation = await prisma.designation.findUnique({ where: { id: designationId } });
    if (!designation) {
      const error = new Error("Designation not found");
      error.statusCode = 400;
      throw error;
    }
  }

  if (reportingManagerId) {
    const manager = await prisma.employee.findUnique({ where: { id: reportingManagerId } });
    if (!manager) {
      const error = new Error("Reporting manager not found");
      error.statusCode = 400;
      throw error;
    }
  }
};

const ensureNoReportingCycle = async (employeeId, reportingManagerId) => {
  if (!reportingManagerId) return;

  if (employeeId === reportingManagerId) {
    const error = new Error("Employee cannot report to themselves");
    error.statusCode = 400;
    throw error;
  }

  const visited = new Set([employeeId]);
  let currentManagerId = reportingManagerId;

  while (currentManagerId) {
    if (visited.has(currentManagerId)) {
      const error = new Error("Reporting hierarchy cannot contain cycles");
      error.statusCode = 400;
      throw error;
    }

    visited.add(currentManagerId);
    const manager = await prisma.employee.findUnique({
      where: { id: currentManagerId },
      select: { reportingManagerId: true },
    });

    currentManagerId = manager?.reportingManagerId || null;
  }
};

const mapEmployee = (employee) => ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
  role: employee.role,
  department: employee.orgDepartment?.name || employee.department || null,
  departmentId: employee.departmentId,
  phone: employee.phone,
  designation: employee.jobDesignation?.name || employee.designation || null,
  designationId: employee.designationId,
  isManager: employee.jobDesignation?.isManager || false,
  avatar: employee.avatar,
  joiningDate: employee.joiningDate,
  lastWorkingDate: employee.lastWorkingDate,
  exitDate: employee.exitDate,
  exitReason: employee.exitReason,
  status: employee.status,
  reportingManagerId: employee.reportingManagerId,
  reportingManagerName: employee.reportingManager?.name || null,
  directReportsCount: employee._count?.directReports || 0,
  createdAt: employee.createdAt,
  salary: employee.compensations?.[0] ? Number(employee.compensations[0].annualSalary) : 0,
  annualSalary: employee.compensations?.[0] ? Number(employee.compensations[0].annualSalary) : 0,
  salaryEffectiveFrom: employee.compensations?.[0]?.effectiveFrom || null,
});

const upsertCompensation = async ({ employeeId, salary, salaryEffectiveFrom, fallbackDate }) => {
  const annualSalary = optionalMoney(salary);
  if (annualSalary === undefined) return;

  if (!Number.isFinite(annualSalary) || annualSalary <= 0) {
    const error = new Error("Salary must be a positive number");
    error.statusCode = 400;
    throw error;
  }

  const effectiveFrom = optionalDate(salaryEffectiveFrom) || optionalDate(fallbackDate) || new Date();
  await prisma.$transaction(async (transaction) => {
    const existing = await transaction.employeeCompensation.findUnique({
      where: {
        employeeId_effectiveFrom: {
          employeeId,
          effectiveFrom,
        },
      },
    });

    if (existing) {
      await transaction.employeeCompensation.update({
        where: { id: existing.id },
        data: {
          annualSalary,
          currency: "INR",
        },
      });
      return;
    }

    await transaction.employeeCompensation.updateMany({
      where: {
        employeeId,
        effectiveFrom: { lt: effectiveFrom },
        effectiveTo: null,
      },
      data: {
        effectiveTo: new Date(effectiveFrom.getTime() - 1),
      },
    });

    await transaction.employeeCompensation.create({
      data: {
        employeeId,
        annualSalary,
        currency: "INR",
        effectiveFrom,
      },
    });
  });
};

const rollbackInvitedEmployeeCreation = async (employeeId) => {
  try {
    await prisma.employee.delete({ where: { id: employeeId } });
    return true;
  } catch (rollbackError) {
    console.error("Employee invite rollback failed", {
      employeeId,
      code: rollbackError.code,
      message: rollbackError.message,
    });
    return false;
  }
};

const assignProfileFields = async (target, data) => {
  if (data.department !== undefined) target.department = optionalString(data.department);
  if (data.phone !== undefined) target.phone = optionalString(data.phone);
  if (data.designation !== undefined) target.designation = optionalString(data.designation);
  if (data.avatar !== undefined) target.avatar = optionalString(data.avatar);
  if (data.joiningDate !== undefined) target.joiningDate = optionalDate(data.joiningDate);
  if (data.lastWorkingDate !== undefined) target.lastWorkingDate = optionalDate(data.lastWorkingDate);
  if (data.exitDate !== undefined) target.exitDate = optionalDate(data.exitDate);
  if (data.exitReason !== undefined) target.exitReason = optionalString(data.exitReason);
  if (data.status !== undefined) target.status = optionalString(data.status);

  if (data.departmentId !== undefined) {
    target.departmentId = optionalId(data.departmentId);
    if (target.departmentId) {
      const department = await prisma.department.findUnique({ where: { id: target.departmentId } });
      if (department) target.department = department.name;
    }
  }

  if (data.designationId !== undefined) {
    target.designationId = optionalId(data.designationId);
    if (target.designationId) {
      const designation = await prisma.designation.findUnique({ where: { id: target.designationId } });
      if (designation) target.designation = designation.name;
    }
  }

  if (data.reportingManagerId !== undefined) {
    target.reportingManagerId = optionalId(data.reportingManagerId);
  }

  await ensureReferenceExists({
    departmentId: target.departmentId,
    designationId: target.designationId,
    reportingManagerId: target.reportingManagerId,
  });
};

const getEmployees = async () => {
  const employees = await prisma.employee.findMany({
    select: employeeSelect,
    orderBy: { id: "asc" },
  });

  return employees.map(mapEmployee);
};

const getEmployeeById = async (id) => {
  const employee = await prisma.employee.findUnique({
    where: { id },
    select: employeeSelect,
  });

  return employee ? mapEmployee(employee) : null;
};

const isInReportingHierarchy = async ({ managerId, employeeId }) => {
  if (!managerId || !employeeId || Number(managerId) === Number(employeeId)) return false;

  let current = await prisma.employee.findUnique({
    where: { id: Number(employeeId) },
    select: { reportingManagerId: true },
  });
  const visited = new Set([Number(employeeId)]);

  while (current?.reportingManagerId) {
    const currentManagerId = Number(current.reportingManagerId);
    if (currentManagerId === Number(managerId)) return true;
    if (visited.has(currentManagerId)) return false;
    visited.add(currentManagerId);
    current = await prisma.employee.findUnique({
      where: { id: currentManagerId },
      select: { reportingManagerId: true },
    });
  }

  return false;
};

const createEmployee = async ({ name, email, password, role, department, phone, designation, avatar, joiningDate, lastWorkingDate, exitDate, exitReason, status, departmentId, designationId, reportingManagerId, salary, salaryEffectiveFrom }) => {
  const requiresPasswordSetup = !password;
  if (!requiresPasswordSetup && validatePasswordPolicy(password).length) {
    const error = new Error(PASSWORD_POLICY_MESSAGE);
    error.statusCode = 400;
    throw error;
  }

  const initialPassword = requiresPasswordSetup ? generatePlaceholderPassword() : password;
  const hashedPassword = await bcrypt.hash(initialPassword, SALT_ROUNDS);
  const data = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: hashedPassword,
    role: role || "employee",
    mustSetPassword: requiresPasswordSetup,
  };

  await assignProfileFields(data, { department, phone, designation, avatar, joiningDate, lastWorkingDate, exitDate, exitReason, status, departmentId, designationId, reportingManagerId });

  const employee = await prisma.employee.create({
    data,
    select: employeeSelect,
  });

  await upsertCompensation({
    employeeId: employee.id,
    salary,
    salaryEffectiveFrom,
    fallbackDate: joiningDate || employee.joiningDate || employee.createdAt,
  });

  const createdEmployee = await getEmployeeById(employee.id);
  if (!requiresPasswordSetup) return createdEmployee;

  let invite;
  try {
    invite = await accountTokenService.issueToken({ employee: createdEmployee, type: "invite" });
  } catch (error) {
    const rollbackSucceeded = await rollbackInvitedEmployeeCreation(employee.id);
    console.error("Employee creation rolled back after invite email failure", {
      employeeId: employee.id,
      email: createdEmployee.email,
      rollbackSucceeded,
      code: error.code,
      command: error.command,
      message: error.message,
    });

    const inviteError = new Error(INVITE_EMAIL_FAILURE_MESSAGE);
    inviteError.statusCode = 424;
    inviteError.cause = error;
    throw inviteError;
  }

  return {
    ...createdEmployee,
    inviteSent: true,
    inviteExpiresAt: invite.expiresAt,
    ...(invite.previewUrl ? { invitePreviewUrl: invite.previewUrl } : {}),
  };
};

const updateEmployee = async (id, data) => {
  const updateData = {};

  if (data.name !== undefined) {
    updateData.name = data.name.trim();
  }

  if (data.email !== undefined) {
    updateData.email = data.email.trim().toLowerCase();
  }

  if (data.role !== undefined) {
    updateData.role = data.role;
  }

  if (data.password !== undefined) {
    if (validatePasswordPolicy(data.password).length) {
      const error = new Error(PASSWORD_POLICY_MESSAGE);
      error.statusCode = 400;
      throw error;
    }
    updateData.password = await bcrypt.hash(data.password, SALT_ROUNDS);
  }

  await assignProfileFields(updateData, data);

  await ensureNoReportingCycle(id, updateData.reportingManagerId);

  const employee = await prisma.employee.update({
    where: { id },
    data: updateData,
    select: employeeSelect,
  });

  await upsertCompensation({
    employeeId: id,
    salary: data.salary,
    salaryEffectiveFrom: data.salaryEffectiveFrom,
    fallbackDate: employee.joiningDate || employee.createdAt,
  });

  return getEmployeeById(id);
};

const forceDeleteEmployee = async (id) => {
  const employee = await prisma.employee.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!employee) return null;

  await prisma.$transaction(async (transaction) => {
    const employeeReviews = await transaction.performanceReview.findMany({
      where: { employeeId: id },
      select: { id: true },
    });
    const employeeReviewIds = employeeReviews.map((review) => review.id);
    const organizedMeetings = await transaction.meeting.findMany({
      where: { organizerId: id },
      select: { id: true },
    });
    const organizedMeetingIds = organizedMeetings.map((meeting) => meeting.id);

    if (organizedMeetingIds.length) {
      await transaction.meetingNotification.deleteMany({
        where: { meetingId: { in: organizedMeetingIds } },
      });
      await transaction.meetingAuditLog.deleteMany({
        where: { meetingId: { in: organizedMeetingIds } },
      });
      await transaction.meetingParticipant.deleteMany({
        where: { meetingId: { in: organizedMeetingIds } },
      });
      await transaction.meeting.deleteMany({
        where: { id: { in: organizedMeetingIds } },
      });
    }

    await transaction.meetingNotification.deleteMany({ where: { recipientId: id } });
    await transaction.meetingParticipant.deleteMany({ where: { employeeId: id } });
    await transaction.performanceNotification.deleteMany({
      where: {
        OR: [
          { recipientId: id },
          ...(employeeReviewIds.length ? [{ reviewId: { in: employeeReviewIds } }] : []),
        ],
      },
    });
    await transaction.performanceReview.deleteMany({ where: { employeeId: id } });
    await transaction.performanceReview.updateMany({
      where: { managerId: id },
      data: { managerId: null },
    });
    await transaction.performanceReview.updateMany({
      where: { reopenedById: id },
      data: { reopenedById: null },
    });

    await transaction.employee.updateMany({
      where: { reportingManagerId: id },
      data: { reportingManagerId: null },
    });
    await transaction.department.updateMany({
      where: { headId: id },
      data: { headId: null },
    });

    await transaction.employee.delete({ where: { id } });
  });

  return true;
};

module.exports = {
  getEmployees,
  getEmployeeById,
  forceDeleteEmployee,
  isInReportingHierarchy,
  createEmployee,
  updateEmployee,
};
