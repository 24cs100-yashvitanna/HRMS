const test = require("node:test");
const assert = require("node:assert/strict");

const { buildItemData } = require("../src/services/payrollService");

const period = "2026-06";
const monthlySalary = 120000;
const annualSalary = monthlySalary * 12;
const periodWorkingDays = 22;
const periodEnd = new Date("2026-06-30T23:59:59.999Z");

const attendance = (dates) => dates.map((date) => ({
  date,
  checkIn: new Date(`${date}T09:00:00.000Z`),
}));

const calculate = ({ joiningDate, lastWorkingDate, exitDate, attendanceDates }) => buildItemData({
  employee: {
    id: 1,
    joiningDate: joiningDate ? new Date(`${joiningDate}T00:00:00.000Z`) : null,
    lastWorkingDate: lastWorkingDate ? new Date(`${lastWorkingDate}T00:00:00.000Z`) : null,
    exitDate: exitDate ? new Date(`${exitDate}T00:00:00.000Z`) : null,
  },
  period,
  payrollRunId: 1,
  compensation: { annualSalary },
  attendance: attendance(attendanceDates),
  leaves: [],
  now: periodEnd,
});

const assertPayroll = (actual, expected) => {
  assert.equal(actual.periodWorkingDays, periodWorkingDays);
  assert.equal(actual.employmentDays, expected.employmentDays);
  assert.equal(actual.absentDays, 0);
  assert.equal(actual.lopDays, 0);
  assert.equal(actual.employmentProrationDeduction, expected.prorationDeduction);
  assert.equal(actual.lopDeduction, 0);
  assert.equal(actual.absenceDeduction, 0);
  assert.equal(actual.grossPay, expected.grossPay);
  assert.equal(actual.netPay, expected.netPay);
};

test("join on the 15th is prorated by employment weekdays", () => {
  const actual = calculate({
    joiningDate: "2026-06-15",
    attendanceDates: [
      "2026-06-15", "2026-06-16", "2026-06-17", "2026-06-18", "2026-06-19",
      "2026-06-22", "2026-06-23", "2026-06-24", "2026-06-25", "2026-06-26",
      "2026-06-29", "2026-06-30",
    ],
  });

  assertPayroll(actual, {
    employmentDays: 12,
    grossPay: 65454.55,
    prorationDeduction: 54545.45,
    netPay: 65454.55,
  });
});

test("leave on the 15th is prorated without post-exit absences", () => {
  const actual = calculate({
    joiningDate: "2026-01-01",
    lastWorkingDate: "2026-06-15",
    exitDate: "2026-06-16",
    attendanceDates: [
      "2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04", "2026-06-05",
      "2026-06-08", "2026-06-09", "2026-06-10", "2026-06-11", "2026-06-12",
      "2026-06-15",
    ],
  });

  assertPayroll(actual, {
    employmentDays: 11,
    grossPay: 60000,
    prorationDeduction: 60000,
    netPay: 60000,
  });
});

test("join and leave in the same month is prorated to that employment window", () => {
  const actual = calculate({
    joiningDate: "2026-06-10",
    lastWorkingDate: "2026-06-20",
    attendanceDates: [
      "2026-06-10", "2026-06-11", "2026-06-12",
      "2026-06-15", "2026-06-16", "2026-06-17", "2026-06-18", "2026-06-19",
    ],
  });

  assertPayroll(actual, {
    employmentDays: 8,
    grossPay: 43636.36,
    prorationDeduction: 76363.64,
    netPay: 43636.36,
  });
});

test("inactive after the payroll period still receives full eligible payroll", () => {
  const actual = calculate({
    joiningDate: "2026-01-01",
    lastWorkingDate: "2026-07-15",
    exitDate: "2026-07-16",
    attendanceDates: [
      "2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04", "2026-06-05",
      "2026-06-08", "2026-06-09", "2026-06-10", "2026-06-11", "2026-06-12",
      "2026-06-15", "2026-06-16", "2026-06-17", "2026-06-18", "2026-06-19",
      "2026-06-22", "2026-06-23", "2026-06-24", "2026-06-25", "2026-06-26",
      "2026-06-29", "2026-06-30",
    ],
  });

  assertPayroll(actual, {
    employmentDays: 22,
    grossPay: 120000,
    prorationDeduction: 0,
    netPay: 120000,
  });
});

test("inactive during the payroll period receives final payroll for eligible days", () => {
  const actual = calculate({
    joiningDate: "2026-01-01",
    lastWorkingDate: "2026-06-15",
    exitDate: "2026-06-30",
    attendanceDates: [
      "2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04", "2026-06-05",
      "2026-06-08", "2026-06-09", "2026-06-10", "2026-06-11", "2026-06-12",
      "2026-06-15",
    ],
  });

  assertPayroll(actual, {
    employmentDays: 11,
    grossPay: 60000,
    prorationDeduction: 60000,
    netPay: 60000,
  });
});
