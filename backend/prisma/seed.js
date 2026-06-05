require("dotenv").config();

const bcrypt = require("bcrypt");
const prisma = require("../src/database/prisma");

const SALT_ROUNDS = 10;
const DEMO_PASSWORD = "demo1234";

const demoEmployees = [
  {
    name: "Admin User",
    email: "admin@futurrizon.co",
    role: "admin",
    department: "People Ops",
    designation: "Department Head",
    isManager: true,
  },
  {
    name: "HR User",
    email: "hr@futurrizon.co",
    role: "hr",
    department: "People Ops",
    designation: "HR Manager",
    isManager: true,
  },
  {
    name: "Manager User",
    email: "manager@futurrizon.co",
    role: "employee",
    department: "Engineering",
    designation: "Team Lead",
    isManager: true,
  },
  {
    name: "Employee User",
    email: "employee@futurrizon.co",
    role: "employee",
    department: "Engineering",
    designation: "Software Engineer",
    isManager: false,
  },
];

const departments = ["Engineering", "People Ops", "Finance", "Sales", "Marketing", "Design", "Product"];
const designations = [
  { name: "Department Head", department: "People Ops", isManager: true },
  { name: "HR Manager", department: "People Ops", isManager: true },
  { name: "Software Engineer", department: "Engineering", isManager: false },
  { name: "Team Lead", department: "Engineering", isManager: true },
  { name: "Finance Analyst", department: "Finance", isManager: false },
];

async function main() {
  const hashedPassword = await bcrypt.hash(DEMO_PASSWORD, SALT_ROUNDS);
  const departmentByName = new Map();

  for (const name of departments) {
    const department = await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name },
    });
    departmentByName.set(name, department);
  }

  const designationByName = new Map();

  for (const item of designations) {
    const department = departmentByName.get(item.department);
    const designation = await prisma.designation.upsert({
      where: {
        name_departmentId: {
          name: item.name,
          departmentId: department?.id || null,
        },
      },
      update: {
        isManager: item.isManager,
      },
      create: {
        name: item.name,
        departmentId: department?.id || null,
        isManager: item.isManager,
      },
    });
    designationByName.set(`${item.department}:${item.name}`, designation);
  }

  const employeeByEmail = new Map();

  for (const employee of demoEmployees) {
    const department = departmentByName.get(employee.department);
    const designation = designationByName.get(`${employee.department}:${employee.designation}`);

    const saved = await prisma.employee.upsert({
      where: { email: employee.email },
      update: {
        name: employee.name,
        password: hashedPassword,
        role: employee.role,
        department: department?.name,
        departmentId: department?.id,
        designation: designation?.name,
        designationId: designation?.id,
      },
      create: {
        name: employee.name,
        email: employee.email,
        password: hashedPassword,
        role: employee.role,
        department: department?.name,
        departmentId: department?.id,
        designation: designation?.name,
        designationId: designation?.id,
      },
    });
    employeeByEmail.set(employee.email, saved);
  }

  const manager = employeeByEmail.get("manager@futurrizon.co");
  if (manager) {
    await prisma.employee.update({
      where: { email: "employee@futurrizon.co" },
      data: { reportingManagerId: manager.id },
    });
  }

  console.log("Demo accounts seeded successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
