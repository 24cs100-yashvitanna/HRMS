const prisma = require("../database/prisma");

const toNullableId = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return Number(value);
};

const selectDesignation = {
  id: true,
  name: true,
  departmentId: true,
  isManager: true,
  createdAt: true,
  updatedAt: true,
  department: {
    select: {
      id: true,
      name: true,
    },
  },
  _count: {
    select: {
      employees: true,
    },
  },
};

const mapDesignation = (designation) => ({
  id: designation.id,
  name: designation.name,
  departmentId: designation.departmentId,
  departmentName: designation.department?.name || null,
  isManager: designation.isManager,
  employeeCount: designation._count?.employees || 0,
  createdAt: designation.createdAt,
  updatedAt: designation.updatedAt,
});

const getDesignations = async ({ departmentId } = {}) => {
  const where = departmentId ? { departmentId: Number(departmentId) } : {};
  const designations = await prisma.designation.findMany({
    where,
    select: selectDesignation,
    orderBy: [{ departmentId: "asc" }, { name: "asc" }],
  });

  return designations.map(mapDesignation);
};

const getDesignationById = async (id) => {
  const designation = await prisma.designation.findUnique({
    where: { id },
    select: selectDesignation,
  });

  return designation ? mapDesignation(designation) : null;
};

const createDesignation = async ({ name, departmentId, isManager }) => {
  const designation = await prisma.designation.create({
    data: {
      name: name.trim(),
      departmentId: toNullableId(departmentId),
      isManager: Boolean(isManager),
    },
    select: selectDesignation,
  });

  return mapDesignation(designation);
};

const updateDesignation = async (id, data) => {
  const updateData = {};
  if (data.name !== undefined) updateData.name = data.name.trim();
  if (data.departmentId !== undefined) updateData.departmentId = toNullableId(data.departmentId);
  if (data.isManager !== undefined) updateData.isManager = Boolean(data.isManager);

  const designation = await prisma.designation.update({
    where: { id },
    data: updateData,
    select: selectDesignation,
  });

  return mapDesignation(designation);
};

const deleteDesignation = async (id) => {
  await prisma.designation.delete({ where: { id } });
};

module.exports = {
  getDesignations,
  getDesignationById,
  createDesignation,
  updateDesignation,
  deleteDesignation,
};
