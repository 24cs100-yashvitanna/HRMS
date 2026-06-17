const bcrypt = require("bcrypt");

const prisma = require("../database/prisma");
const env = require("../config/env");
const accountTokenService = require("./accountTokenService");
const { generateToken } = require("../utils/jwt");
const { PASSWORD_POLICY_MESSAGE, validatePasswordPolicy } = require("../utils/validation");

const SALT_ROUNDS = 10;

const employeeInclude = {
  jobDesignation: {
    select: {
      isManager: true,
    },
  },
  _count: {
    select: {
      directReports: true,
    },
  },
};

const sanitizeEmployee = (employee) => {
  const { password, jobDesignation, _count, ...safeEmployee } = employee;

  return {
    ...safeEmployee,
    isManager: Boolean(jobDesignation?.isManager),
    directReportsCount: _count?.directReports || 0,
  };
};

const registerEmployee = async ({ name, email, password }) => {
  if (validatePasswordPolicy(password).length) {
    const error = new Error(PASSWORD_POLICY_MESSAGE);
    error.statusCode = 400;
    throw error;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingEmployee = await prisma.employee.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingEmployee) {
    const error = new Error("Employee with this email already exists");
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const employee = await prisma.employee.create({
    data: {
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "employee",
    },
  });

  return {
    employee: sanitizeEmployee(employee),
    token: generateToken(employee),
  };
};

const loginEmployee = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const employee = await prisma.employee.findUnique({
    where: { email: normalizedEmail },
    include: employeeInclude,
  });

  if (!employee) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  if (String(employee.status || "Active").toLowerCase() === "inactive") {
    const error = new Error("This employee account is inactive. Contact HR or an administrator.");
    error.statusCode = 403;
    throw error;
  }

  if (employee.mustSetPassword) {
    const error = new Error("Please set your password using the invitation email.");
    error.statusCode = 403;
    throw error;
  }

  if (employee.lockedUntil && employee.lockedUntil > new Date()) {
    const error = new Error("Account is temporarily locked. Try again later.");
    error.statusCode = 423;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(password, employee.password);

  if (!isPasswordValid) {
    const failedLoginAttempts = Number(employee.failedLoginAttempts || 0) + 1;
    const lockAccount = failedLoginAttempts >= env.maxLoginAttempts;
    await prisma.employee.update({
      where: { id: employee.id },
      data: {
        failedLoginAttempts: lockAccount ? 0 : failedLoginAttempts,
        lockedUntil: lockAccount
          ? new Date(Date.now() + env.lockoutMinutes * 60 * 1000)
          : null,
      },
    });
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  const authenticatedEmployee = await prisma.employee.update({
    where: { id: employee.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
    include: employeeInclude,
  });

  return {
    employee: sanitizeEmployee(authenticatedEmployee),
    token: generateToken(authenticatedEmployee),
  };
};

const requestPasswordReset = async ({ email }) => {
  const employee = await prisma.employee.findUnique({
    where: { email: email.trim().toLowerCase() },
  });

  if (!employee) return {};
  return accountTokenService.issueToken({ employee, type: "reset" });
};

const setPassword = async ({ token, type, password }) => {
  if (validatePasswordPolicy(password).length) {
    const error = new Error(PASSWORD_POLICY_MESSAGE);
    error.statusCode = 400;
    throw error;
  }

  const accountToken = await accountTokenService.getValidToken({ token, type });
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  await prisma.$transaction([
    prisma.employee.update({
      where: { id: accountToken.employeeId },
      data: {
        password: hashedPassword,
        mustSetPassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.accountToken.update({
      where: { id: accountToken.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { email: accountToken.employee.email };
};

const getEmployeeById = async (id) => {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: employeeInclude,
  });

  return employee ? sanitizeEmployee(employee) : null;
};

module.exports = {
  getEmployeeById,
  loginEmployee,
  registerEmployee,
  requestPasswordReset,
  setPassword,
};
