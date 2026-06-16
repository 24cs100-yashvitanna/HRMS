const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");

const prisma = require("../src/database/prisma");
const accountTokenService = require("../src/services/accountTokenService");
const authService = require("../src/services/authService");
const employeeService = require("../src/services/employeeService");

const originals = {
  employeeFindUnique: prisma.employee.findUnique,
  employeeCreate: prisma.employee.create,
  employeeUpdate: prisma.employee.update,
  issueToken: accountTokenService.issueToken,
};

const restoreMocks = () => {
  prisma.employee.findUnique = originals.employeeFindUnique;
  prisma.employee.create = originals.employeeCreate;
  prisma.employee.update = originals.employeeUpdate;
  accountTokenService.issueToken = originals.issueToken;
};

test.afterEach(restoreMocks);

const buildEmployee = async (overrides = {}) => ({
  id: 101,
  name: "Demo Employee",
  email: "demo.employee@example.com",
  password: await bcrypt.hash("ValidPass@123", 4),
  role: "employee",
  status: "Active",
  mustSetPassword: false,
  failedLoginAttempts: 0,
  lockedUntil: null,
  jobDesignation: null,
  _count: { directReports: 0 },
  ...overrides,
});

test("login blocks inactive employees", async () => {
  prisma.employee.findUnique = async () => buildEmployee({ status: "Inactive" });

  await assert.rejects(
    () => authService.loginEmployee({ email: "demo.employee@example.com", password: "ValidPass@123" }),
    (error) => {
      assert.equal(error.statusCode, 403);
      assert.match(error.message, /inactive/i);
      return true;
    }
  );
});

test("login blocks employees who still need invitation password setup", async () => {
  prisma.employee.findUnique = async () => buildEmployee({ mustSetPassword: true });

  await assert.rejects(
    () => authService.loginEmployee({ email: "demo.employee@example.com", password: "ValidPass@123" }),
    (error) => {
      assert.equal(error.statusCode, 403);
      assert.equal(error.message, "Please set your password using the invitation email.");
      return true;
    }
  );
});

test("createEmployee creates invite setup state without exposing a temporary password", async () => {
  let capturedCreateData;
  let capturedTokenRequest;
  const createdAt = new Date("2026-06-16T00:00:00.000Z");
  const createdRecord = {
    id: 202,
    name: "Invite User",
    email: "invite.user@example.com",
    role: "employee",
    department: null,
    phone: "+91 99999 99999",
    designation: null,
    avatar: null,
    joiningDate: null,
    lastWorkingDate: null,
    exitDate: null,
    exitReason: null,
    status: "Active",
    departmentId: null,
    designationId: null,
    reportingManagerId: null,
    createdAt,
    orgDepartment: null,
    jobDesignation: null,
    reportingManager: null,
    compensations: [],
    _count: { directReports: 0 },
  };

  prisma.employee.create = async ({ data }) => {
    capturedCreateData = data;
    return createdRecord;
  };
  prisma.employee.findUnique = async () => createdRecord;
  accountTokenService.issueToken = async ({ employee, type }) => {
    capturedTokenRequest = { employee, type };
    return {
      expiresAt: new Date("2026-06-19T00:00:00.000Z"),
      previewUrl: "http://localhost:5173/reset-password?token=preview&type=invite",
    };
  };

  const employee = await employeeService.createEmployee({
    name: "Invite User",
    email: "invite.user@example.com",
    role: "employee",
    phone: "+91 99999 99999",
    status: "Active",
  });

  assert.equal(capturedCreateData.mustSetPassword, true);
  assert.equal(capturedCreateData.email, "invite.user@example.com");
  assert.equal(capturedTokenRequest.type, "invite");
  assert.equal(capturedTokenRequest.employee.id, 202);
  assert.equal(employee.inviteSent, true);
  assert.equal(employee.temporaryPassword, undefined);
});

test("forgot password still issues reset tokens", async () => {
  const employee = await buildEmployee();
  let capturedType;
  prisma.employee.findUnique = async () => employee;
  accountTokenService.issueToken = async ({ type }) => {
    capturedType = type;
    return { expiresAt: new Date("2026-06-16T01:00:00.000Z") };
  };

  await authService.requestPasswordReset({ email: "demo.employee@example.com" });

  assert.equal(capturedType, "reset");
});
