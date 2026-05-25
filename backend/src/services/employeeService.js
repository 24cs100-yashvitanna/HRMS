const bcrypt = require("bcrypt");

const prisma = require("../database/prisma");

const SALT_ROUNDS = 10;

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
  status: true,
  createdAt: true,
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

const assignProfileFields = (target, data) => {
  if (data.department !== undefined) target.department = optionalString(data.department);
  if (data.phone !== undefined) target.phone = optionalString(data.phone);
  if (data.designation !== undefined) target.designation = optionalString(data.designation);
  if (data.avatar !== undefined) target.avatar = optionalString(data.avatar);
  if (data.joiningDate !== undefined) target.joiningDate = optionalDate(data.joiningDate);
  if (data.status !== undefined) target.status = optionalString(data.status);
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

const createEmployee = async ({ name, email, password, role, department, phone, designation, avatar, joiningDate, status }) => {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const data = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: hashedPassword,
    role: role || "employee",
  };

  assignProfileFields(data, { department, phone, designation, avatar, joiningDate, status });

  return prisma.employee.create({
    data,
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

  assignProfileFields(updateData, data);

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
