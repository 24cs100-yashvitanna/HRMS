const bcrypt = require("bcrypt");

const prisma = require("../database/prisma");
const { generateToken } = require("../utils/jwt");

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

const registerEmployee = async ({ name, email, password, role }) => {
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
      role: role || "employee",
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

  const isPasswordValid = await bcrypt.compare(password, employee.password);

  if (!isPasswordValid) {
    const error = new Error("Invalid email or password");
    error.statusCode = 401;
    throw error;
  }

  return {
    employee: sanitizeEmployee(employee),
    token: generateToken(employee),
  };
};

const getEmployeeById = async (id) => {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: employeeInclude,
  });

  return employee ? sanitizeEmployee(employee) : null;
};

module.exports = {
  registerEmployee,
  loginEmployee,
  getEmployeeById,
};
