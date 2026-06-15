const prisma = require("../database/prisma");

const isPeopleRole = (role) => role === "admin" || role === "hr";
const UNPAID_LEAVE_PATTERN = /\b(unpaid|lop|loss of pay|loss-of-pay|no pay|without pay)\b/i;

const currentPeriod = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const toNumber = (value) => Number(value || 0);

const roundMoney = (value) => Math.round(Number(value || 0) * 100) / 100;
const roundDays = (value) => Math.round(Number(value || 0) * 100) / 100;

const formatPeriod = (period) => {
  const [year, month] = String(period).split("-").map(Number);
  if (!year || !month) return period;
  return new Date(year, month - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
};

const assertPeriod = (period) => {
  const value = period || currentPeriod();
  if (!/^\d{4}-\d{2}$/.test(value)) {
    const error = new Error("Payroll period must use YYYY-MM format");
    error.statusCode = 400;
    throw error;
  }
  return value;
};

const periodBounds = (period) => {
  const [year, month] = String(period).split("-").map(Number);
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
  };
};

const dateKey = (date) => date.toISOString().slice(0, 10);

const startOfUtcDay = (date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

const addUtcDays = (date, days) => {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
};

const isWorkingDay = (date) => {
  const day = date.getUTCDay();
  return day !== 0 && day !== 6;
};

const clampStart = (left, right) => (left > right ? left : right);
const clampEnd = (left, right) => (left < right ? left : right);

const eachWorkingDateKey = (start, end) => {
  const dates = [];
  let cursor = startOfUtcDay(start);
  const last = startOfUtcDay(end);
  while (cursor <= last) {
    if (isWorkingDay(cursor)) dates.push(dateKey(cursor));
    cursor = addUtcDays(cursor, 1);
  }
  return dates;
};

const overlapWorkingDays = (startDate, endDate, periodStart, periodEnd) => {
  const start = clampStart(startOfUtcDay(new Date(startDate)), startOfUtcDay(periodStart));
  const end = clampEnd(startOfUtcDay(new Date(endDate)), startOfUtcDay(periodEnd));
  if (start > end) return 0;
  return eachWorkingDateKey(start, end).length;
};

const employmentStartFor = (employee, periodStart) => (
  employee.joiningDate ? clampStart(periodStart, startOfUtcDay(new Date(employee.joiningDate))) : periodStart
);

const employmentEndFor = (employee, periodEnd) => {
  const exitBoundary = employee.lastWorkingDate || employee.exitDate;
  return exitBoundary ? clampEnd(periodEnd, startOfUtcDay(new Date(exitBoundary))) : periodEnd;
};

const hasEmploymentOverlap = (employee, periodStart, periodEnd) => (
  employmentStartFor(employee, periodStart) <= employmentEndFor(employee, periodEnd)
);

const leaveDaysByType = (leaves, periodStart, periodEnd) => leaves.reduce((totals, leave) => {
  if (leave.status !== "Approved") return totals;
  const days = overlapWorkingDays(leave.startDate, leave.endDate, periodStart, periodEnd);
  if (!days) return totals;
  if (UNPAID_LEAVE_PATTERN.test(leave.type || "")) {
    totals.unpaidLeaveDays += days;
  } else {
    totals.paidLeaveDays += days;
  }
  return totals;
}, { paidLeaveDays: 0, unpaidLeaveDays: 0 });

const getEffectiveCompensation = (employee, periodEnd) => {
  const records = employee.compensations || [];
  return records
    .filter((record) => new Date(record.effectiveFrom) <= periodEnd && (!record.effectiveTo || new Date(record.effectiveTo) >= periodEnd))
    .sort((left, right) => new Date(right.effectiveFrom) - new Date(left.effectiveFrom))[0]
    || records
      .filter((record) => new Date(record.effectiveFrom) <= periodEnd)
      .sort((left, right) => new Date(right.effectiveFrom) - new Date(left.effectiveFrom))[0]
    || null;
};

const payrollItemInclude = {
  employee: {
    select: {
      id: true,
      name: true,
      email: true,
      department: true,
      designation: true,
      avatar: true,
      departmentId: true,
      designationId: true,
    },
  },
  payrollRun: {
    select: {
      id: true,
      period: true,
      status: true,
      generatedAt: true,
      paidAt: true,
    },
  },
};

const mapPayrollItem = (item) => ({
  id: item.id,
  payrollRunId: item.payrollRunId,
  employeeId: item.employeeId,
  employeeName: item.employee?.name || "Employee",
  email: item.employee?.email || null,
  avatar: item.employee?.avatar || null,
  department: item.employee?.department || null,
  departmentId: item.employee?.departmentId,
  title: item.employee?.designation || null,
  designation: item.employee?.designation || null,
  designationId: item.employee?.designationId,
  period: item.period,
  periodLabel: formatPeriod(item.period),
  basicSalary: toNumber(item.basicSalary),
  allowance: toNumber(item.allowance),
  gross: toNumber(item.grossPay),
  tax: toNumber(item.taxDeduction),
  fixedDeduction: toNumber(item.fixedDeduction),
  totalDeduction: toNumber(item.totalDeduction),
  insurance: 0,
  retirement: toNumber(item.fixedDeduction),
  bonus: 0,
  net: toNumber(item.netPay),
  status: item.status,
  paidAt: item.paidAt ? item.paidAt.toISOString() : null,
  generatedAt: item.createdAt?.toISOString?.() || null,
  runStatus: item.payrollRun?.status || null,
  annualSalary: toNumber(item.annualSalary),
  monthlySalary: toNumber(item.monthlySalary),
  periodWorkingDays: toNumber(item.periodWorkingDays),
  employmentDays: toNumber(item.employmentDays),
  workingDays: toNumber(item.workingDays),
  paidLeaveDays: toNumber(item.paidLeaveDays),
  unpaidLeaveDays: toNumber(item.unpaidLeaveDays),
  absentDays: toNumber(item.absentDays),
  payableDays: toNumber(item.payableDays),
  employmentProrationDeduction: toNumber(item.employmentProrationDeduction),
  absenceDeduction: toNumber(item.absenceDeduction),
  lopDays: toNumber(item.lopDays),
  lopDeduction: toNumber(item.lopDeduction),
});

const mapPayrollRun = (run) => ({
  id: run.id,
  period: run.period,
  periodLabel: formatPeriod(run.period),
  status: run.status,
  generatedById: run.generatedById,
  generatedByName: run.generatedBy?.name || null,
  totalEmployees: run.totalEmployees,
  grossTotal: toNumber(run.grossTotal),
  deductionTotal: toNumber(run.deductionTotal),
  netTotal: toNumber(run.netTotal),
  generatedAt: run.generatedAt?.toISOString?.() || null,
  paidAt: run.paidAt ? run.paidAt.toISOString() : null,
  items: run.items?.map(mapPayrollItem),
});

const salaryStructure = [
  { component: "Monthly salary", type: "Earning", percent: "Employee compensation / 12", note: "Effective-dated employee compensation record" },
  { component: "Paid leave", type: "Earning", percent: "Included in payable days", note: "Approved paid leave keeps salary payable" },
  { component: "Loss of pay", type: "Deduction", percent: "Monthly salary / working days", note: "Unpaid leave and absences reduce payable salary" },
  { component: "Net pay", type: "Result", percent: "Gross pay - deductions", note: "Calculated for each payroll run" },
];

const buildItemData = ({ employee, period, payrollRunId, compensation, attendance, leaves, now = new Date() }) => {
  const { start: periodStart, end: periodEnd } = periodBounds(period);
  const periodWorkingDateKeys = eachWorkingDateKey(periodStart, periodEnd);
  const workingStart = employmentStartFor(employee, periodStart);
  const workingEnd = employmentEndFor(employee, periodEnd);
  const workingDateKeys = workingStart > workingEnd ? [] : eachWorkingDateKey(workingStart, workingEnd);
  const elapsedEnd = clampEnd(periodEnd, now);
  const elapsedEmploymentEnd = clampEnd(workingEnd, elapsedEnd);
  const elapsedWorkingKeys = workingStart > elapsedEmploymentEnd ? [] : eachWorkingDateKey(workingStart, elapsedEmploymentEnd);
  const attendanceKeys = new Set(
    attendance
      .filter((record) => record.checkIn)
      .map((record) => record.date)
  );
  const presentDays = elapsedWorkingKeys.filter((key) => attendanceKeys.has(key)).length;
  const leaveTotals = workingStart > workingEnd ? { paidLeaveDays: 0, unpaidLeaveDays: 0 } : leaveDaysByType(leaves, workingStart, workingEnd);
  const elapsedLeaveTotals = workingStart > elapsedEmploymentEnd ? { paidLeaveDays: 0, unpaidLeaveDays: 0 } : leaveDaysByType(leaves, workingStart, elapsedEmploymentEnd);
  const annualSalary = roundMoney(compensation.annualSalary);
  const monthlySalary = roundMoney(annualSalary / 12);
  const periodWorkingDays = roundDays(periodWorkingDateKeys.length);
  const employmentDays = roundDays(workingDateKeys.length);
  const workingDays = employmentDays;
  const paidLeaveDays = roundDays(leaveTotals.paidLeaveDays);
  const unpaidLeaveDays = roundDays(leaveTotals.unpaidLeaveDays);
  const elapsedUnpaidLeaveDays = roundDays(elapsedLeaveTotals.unpaidLeaveDays);
  const elapsedPaidLeaveDays = roundDays(elapsedLeaveTotals.paidLeaveDays);
  const absentDays = roundDays(Math.max(0, elapsedWorkingKeys.length - presentDays - elapsedPaidLeaveDays - elapsedUnpaidLeaveDays));
  const lopDays = roundDays(Math.min(employmentDays, unpaidLeaveDays));
  const payableDays = roundDays(Math.max(0, employmentDays - lopDays - absentDays));
  const perDayRate = periodWorkingDays > 0 ? monthlySalary / periodWorkingDays : 0;
  const proratedGrossPay = roundMoney(perDayRate * employmentDays);
  const employmentProrationDeduction = roundMoney(Math.max(0, monthlySalary - proratedGrossPay));
  const lopDeduction = roundMoney(perDayRate * lopDays);
  const absenceDeduction = roundMoney(perDayRate * absentDays);
  const grossPay = proratedGrossPay;
  const totalDeduction = roundMoney(lopDeduction + absenceDeduction);
  const netPay = roundMoney(Math.max(0, grossPay - totalDeduction));

  return {
    payrollRunId,
    employeeId: employee.id,
    period,
    annualSalary,
    monthlySalary,
    periodWorkingDays,
    employmentDays,
    workingDays,
    paidLeaveDays,
    unpaidLeaveDays,
    absentDays,
    payableDays,
    employmentProrationDeduction,
    absenceDeduction,
    lopDays,
    lopDeduction,
    basicSalary: grossPay,
    allowance: 0,
    grossPay,
    taxDeduction: 0,
    fixedDeduction: 0,
    totalDeduction,
    netPay,
    status: "Generated",
  };
};

const recalculateRunTotals = async (payrollRunId) => {
  const items = await prisma.payrollItem.findMany({ where: { payrollRunId } });
  const totals = items.reduce(
    (acc, item) => ({
      grossTotal: acc.grossTotal + toNumber(item.grossPay),
      deductionTotal: acc.deductionTotal + toNumber(item.totalDeduction),
      netTotal: acc.netTotal + toNumber(item.netPay),
    }),
    { grossTotal: 0, deductionTotal: 0, netTotal: 0 }
  );

  return prisma.payrollRun.update({
    where: { id: payrollRunId },
    data: {
      totalEmployees: items.length,
      grossTotal: roundMoney(totals.grossTotal),
      deductionTotal: roundMoney(totals.deductionTotal),
      netTotal: roundMoney(totals.netTotal),
    },
    include: {
      generatedBy: { select: { name: true } },
      items: { include: payrollItemInclude },
    },
  });
};

const generatePayroll = async ({ period, actor }) => {
  const payrollPeriod = assertPeriod(period);
  const { start: periodStart, end: periodEnd } = periodBounds(payrollPeriod);
  const existingRun = await prisma.payrollRun.findUnique({ where: { period: payrollPeriod } });

  if (existingRun?.status === "Paid" || existingRun?.paidAt) {
    const error = new Error("Paid payroll periods cannot be regenerated. Reopen the run before making changes.");
    error.statusCode = 409;
    throw error;
  }

  const employees = (await prisma.employee.findMany({
    where: {
      OR: [{ joiningDate: null }, { joiningDate: { lte: periodEnd } }],
    },
    include: {
      compensations: {
        where: {
          effectiveFrom: { lte: periodEnd },
          OR: [
            { effectiveTo: null },
            { effectiveTo: { gte: periodStart } },
          ],
        },
        orderBy: { effectiveFrom: "desc" },
      },
    },
    orderBy: { id: "asc" },
  })).filter((employee) => hasEmploymentOverlap(employee, periodStart, periodEnd));

  if (!employees.length) {
    const error = new Error("No active employees found for payroll generation");
    error.statusCode = 400;
    throw error;
  }

  const compensationByEmployee = new Map();
  const missingCompensation = [];
  employees.forEach((employee) => {
    const compensation = getEffectiveCompensation(employee, periodEnd);
    if (!compensation || toNumber(compensation.annualSalary) <= 0) {
      missingCompensation.push(employee.name || employee.email || `Employee #${employee.id}`);
    } else {
      compensationByEmployee.set(employee.id, compensation);
    }
  });

  if (missingCompensation.length) {
    const error = new Error(`Valid employee compensation is required before payroll generation: ${missingCompensation.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  const run = await prisma.payrollRun.upsert({
    where: { period: payrollPeriod },
    update: {
      generatedById: actor.id,
      generatedAt: new Date(),
      status: "Draft",
      paidAt: null,
    },
    create: {
      period: payrollPeriod,
      generatedById: actor.id,
      status: "Draft",
    },
  });

  const employeeIds = employees.map((employee) => employee.id);
  const [attendanceRows, leaveRows] = await Promise.all([
    prisma.attendance.findMany({
      where: {
        employeeId: { in: employeeIds },
        date: { gte: dateKey(periodStart), lte: dateKey(periodEnd) },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: employeeIds },
        status: "Approved",
        startDate: { lte: periodEnd },
        endDate: { gte: periodStart },
      },
    }),
  ]);
  const attendanceByEmployee = new Map(employeeIds.map((employeeId) => [employeeId, []]));
  attendanceRows.forEach((record) => attendanceByEmployee.get(record.employeeId)?.push(record));
  const leaveByEmployee = new Map(employeeIds.map((employeeId) => [employeeId, []]));
  leaveRows.forEach((record) => leaveByEmployee.get(record.employeeId)?.push(record));

  for (const employee of employees) {
    const data = buildItemData({
      employee,
      period: payrollPeriod,
      payrollRunId: run.id,
      compensation: compensationByEmployee.get(employee.id),
      attendance: attendanceByEmployee.get(employee.id) || [],
      leaves: leaveByEmployee.get(employee.id) || [],
    });

    await prisma.payrollItem.upsert({
      where: {
        payrollRunId_employeeId: {
          payrollRunId: run.id,
          employeeId: employee.id,
        },
      },
      update: {
        ...data,
        paidAt: null,
      },
      create: data,
    });
  }

  return mapPayrollRun(await recalculateRunTotals(run.id));
};

const markRunPaid = async ({ runId, actor }) => {
  const run = await prisma.payrollRun.findUnique({ where: { id: runId } });

  if (!run) {
    const error = new Error("Payroll run not found");
    error.statusCode = 404;
    throw error;
  }

  const paidAt = new Date();
  await prisma.payrollRun.update({
    where: { id: runId },
    data: {
      status: "Paid",
      paidAt,
      generatedById: actor.id,
    },
  });
  await prisma.payrollItem.updateMany({
    where: { payrollRunId: runId },
    data: {
      status: "Paid",
      paidAt,
    },
  });

  return mapPayrollRun(await prisma.payrollRun.findUnique({
    where: { id: runId },
    include: {
      generatedBy: { select: { name: true } },
      items: { include: payrollItemInclude, orderBy: { employeeId: "asc" } },
    },
  }));
};

const getPayrollRuns = async () => {
  const runs = await prisma.payrollRun.findMany({
    include: {
      generatedBy: { select: { name: true } },
    },
    orderBy: [{ period: "desc" }, { id: "desc" }],
  });

  return runs.map(mapPayrollRun);
};

const getPayrollItems = async ({ actor, period }) => {
  const where = {
    ...(period ? { period: assertPeriod(period) } : {}),
    ...(isPeopleRole(actor.role) ? {} : { employeeId: actor.id }),
  };

  const items = await prisma.payrollItem.findMany({
    where,
    include: payrollItemInclude,
    orderBy: [{ period: "desc" }, { employeeId: "asc" }],
  });

  return items.map(mapPayrollItem);
};

const getPayslip = async ({ actor, id }) => {
  const numericId = Number(id);
  const where = isPeopleRole(actor.role)
    ? Number.isInteger(numericId) ? { OR: [{ id: numericId }, { employeeId: numericId }] } : { id: -1 }
    : { employeeId: actor.id };

  const item = await prisma.payrollItem.findFirst({
    where,
    include: payrollItemInclude,
    orderBy: [{ period: "desc" }, { id: "desc" }],
  });

  if (!item) {
    const error = new Error("Payslip not found");
    error.statusCode = 404;
    throw error;
  }

  return mapPayrollItem(item);
};

const getPayrollSummary = async ({ actor }) => {
  const currentRun = await prisma.payrollRun.findFirst({
    orderBy: [{ period: "desc" }, { id: "desc" }],
    include: {
      generatedBy: { select: { name: true } },
    },
  });

  const items = await getPayrollItems({ actor, period: currentRun?.period });
  const totals = items.reduce(
    (acc, item) => ({
      gross: acc.gross + item.gross,
      tax: acc.tax + item.totalDeduction,
      net: acc.net + item.net,
      bonus: 0,
    }),
    { gross: 0, tax: 0, net: 0, bonus: 0 }
  );

  const trendRows = await prisma.payrollRun.findMany({
    orderBy: [{ period: "desc" }],
    take: 6,
  });

  return {
    currentRun: currentRun ? mapPayrollRun(currentRun) : null,
    totals,
    currentPayroll: items,
    trend: trendRows.reverse().map((run) => ({
      month: formatPeriod(run.period).split(" ")[0],
      period: run.period,
      gross: toNumber(run.grossTotal),
      net: toNumber(run.netTotal),
      tax: toNumber(run.deductionTotal),
    })),
    salaryStructure,
  };
};

module.exports = {
  buildItemData,
  generatePayroll,
  getPayrollRuns,
  getPayrollItems,
  getPayslip,
  getPayrollSummary,
  markRunPaid,
};
