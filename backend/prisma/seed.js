require("dotenv").config();

const bcrypt = require("bcrypt");
const prisma = require("../src/database/prisma");

const SALT_ROUNDS = 10;
const DEMO_PASSWORD = process.env.DEMO_PASSWORD
  || (process.env.NODE_ENV === "production" ? null : "demo1234");

if (!DEMO_PASSWORD) {
  throw new Error("DEMO_PASSWORD is required when seeding in production");
}

const demoEmployees = [
  {
    name: "Admin User",
    email: "admin@futurrizon.co",
    role: "admin",
    department: "HR",
    designation: "Department Head",
    isManager: true,
    annualSalary: 1800000,
  },
  {
    name: "HR User",
    email: "hr@futurrizon.co",
    role: "hr",
    department: "HR",
    designation: "HR Manager",
    isManager: true,
    annualSalary: 1440000,
  },
  {
    name: "Manager User",
    email: "manager@futurrizon.co",
    role: "employee",
    department: "Technology",
    designation: "Team Lead",
    isManager: true,
    annualSalary: 1320000,
  },
  {
    name: "Employee User",
    email: "employee@futurrizon.co",
    role: "employee",
    department: "Technology",
    designation: "Software Engineer",
    isManager: false,
    annualSalary: 960000,
  },
];

const departments = ["HR", "Technology", "Business", "Finance"];
const designations = [
  { name: "Department Head", department: "HR", isManager: true },
  { name: "HR Manager", department: "HR", isManager: true },
  { name: "Software Engineer", department: "Technology", isManager: false },
  { name: "Team Lead", department: "Technology", isManager: true },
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
        mustSetPassword: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: {
          increment: 1,
        },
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
        mustSetPassword: false,
      },
    });
    employeeByEmail.set(employee.email, saved);

    await prisma.employeeCompensation.upsert({
      where: {
        employeeId_effectiveFrom: {
          employeeId: saved.id,
          effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
        },
      },
      update: {
        annualSalary: employee.annualSalary,
        currency: "INR",
        effectiveTo: null,
      },
      create: {
        employeeId: saved.id,
        annualSalary: employee.annualSalary,
        currency: "INR",
        effectiveFrom: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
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
