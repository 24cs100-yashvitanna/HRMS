const prisma = require("../database/prisma");

const toNullableId = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return Number(value);
};

const selectDepartment = {
  id: true,
  name: true,
  headId: true,
  createdAt: true,
  updatedAt: true,
  head: {
    select: {
      id: true,
      name: true,
    },
  },
  _count: {
    select: {
      employees: true,
      designations: true,
    },
  },
};

const mapDepartment = (department) => ({
  id: department.id,
  name: department.name,
  headId: department.headId,
  headName: department.head?.name || null,
  employeeCount: department._count?.employees || 0,
  designationCount: department._count?.designations || 0,
  createdAt: department.createdAt,
  updatedAt: department.updatedAt,
});

const getDepartments = async () => {
  const departments = await prisma.department.findMany({
    select: selectDepartment,
    orderBy: { name: "asc" },
  });

  return departments.map(mapDepartment);
};

const getDepartmentById = async (id) => {
  const department = await prisma.department.findUnique({
    where: { id },
    select: selectDepartment,
  });

  return department ? mapDepartment(department) : null;
};

const createDepartment = async ({ name, headId }) => {
  const department = await prisma.department.create({
    data: {
      name: name.trim(),
      headId: toNullableId(headId),
    },
    select: selectDepartment,
  });

  return mapDepartment(department);
};

const updateDepartment = async (id, data) => {
  const updateData = {};
  if (data.name !== undefined) updateData.name = data.name.trim();
  if (data.headId !== undefined) updateData.headId = toNullableId(data.headId);

  const department = await prisma.department.update({
    where: { id },
    data: updateData,
    select: selectDepartment,
  });

  return mapDepartment(department);
};

const deleteDepartment = async (id) => {
  await prisma.department.delete({ where: { id } });
};

module.exports = {
  getDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
