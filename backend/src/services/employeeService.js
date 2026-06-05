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
  status: employee.status,
  reportingManagerId: employee.reportingManagerId,
  reportingManagerName: employee.reportingManager?.name || null,
  directReportsCount: employee._count?.directReports || 0,
  createdAt: employee.createdAt,
});

const assignProfileFields = async (target, data) => {
  if (data.department !== undefined) target.department = optionalString(data.department);
  if (data.phone !== undefined) target.phone = optionalString(data.phone);
  if (data.designation !== undefined) target.designation = optionalString(data.designation);
  if (data.avatar !== undefined) target.avatar = optionalString(data.avatar);
  if (data.joiningDate !== undefined) target.joiningDate = optionalDate(data.joiningDate);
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

const createEmployee = async ({ name, email, password, role, department, phone, designation, avatar, joiningDate, status, departmentId, designationId, reportingManagerId }) => {
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const data = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: hashedPassword,
    role: role || "employee",
  };

  await assignProfileFields(data, { department, phone, designation, avatar, joiningDate, status, departmentId, designationId, reportingManagerId });

  const employee = await prisma.employee.create({
    data,
    select: employeeSelect,
  });

  return mapEmployee(employee);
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

  await assignProfileFields(updateData, data);

  await ensureNoReportingCycle(id, updateData.reportingManagerId);

  const employee = await prisma.employee.update({
    where: { id },
    data: updateData,
    select: employeeSelect,
  });

  return mapEmployee(employee);
};

module.exports = {
  getEmployees,
  getEmployeeById,
  isInReportingHierarchy,
  createEmployee,
  updateEmployee,
};
