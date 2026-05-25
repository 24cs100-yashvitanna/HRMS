const bcrypt = require("bcrypt");

const prisma = require("../database/prisma");

const SALT_ROUNDS = 10;

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

const getEmployees = async () => {
  return prisma.employee.findMany({
    select: employeeSelect,
    orderBy: { id: "asc" },
  });
};

const getEmployeeById = async (id) => {
  return prisma.employee.findUnique({
    where: { id },
    select: employeeSelect,
  });
};

const createEmployee = async ({ name, email, password, role }) => {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  return prisma.employee.create({
    data: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role: role || "employee",
    },
    select: employeeSelect,
  });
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
    updateData.password = await bcrypt.hash(data.password, SALT_ROUNDS);
  }

  return prisma.employee.update({
    where: { id },
    data: updateData,
    select: employeeSelect,
  });
};

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
};
