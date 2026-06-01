const prisma = require("../database/prisma");

const TAX_RATE = 0.1;

const isPeopleRole = (role) => role === "admin" || role === "hr";

const currentPeriod = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const toNumber = (value) => Number(value || 0);

const roundMoney = (value) => Math.round(Number(value || 0) * 100) / 100;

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

const defaultProfileForEmployee = (employee) => {
  const designation = `${employee.designation || ""} ${employee.role || ""}`.toLowerCase();
  let basicSalary = 50000;

  if (designation.includes("admin") || designation.includes("head")) basicSalary = 95000;
  else if (designation.includes("manager") || designation.includes("lead")) basicSalary = 80000;
  else if (designation.includes("engineer")) basicSalary = 65000;
  else if (designation.includes("analyst")) basicSalary = 55000;

  return {
    employeeId: employee.id,
    basicSalary,
    allowance: Math.round(basicSalary * 0.2),
    fixedDeduction: Math.round(basicSalary * 0.03),
  };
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
  { component: "Basic salary", type: "Earning", percent: "Profile amount", note: "Stored per employee payroll profile" },
  { component: "Allowance", type: "Earning", percent: "Profile amount", note: "Lightweight monthly allowance" },
  { component: "Withholding deduction", type: "Deduction", percent: "10% of gross", note: "Simple placeholder until tax rules exist" },
  { component: "Fixed deduction", type: "Deduction", percent: "Profile amount", note: "Configured per employee profile" },
];

const ensurePayrollProfiles = async (employees) => {
  const profiles = [];

  for (const employee of employees) {
    const profile = await prisma.payrollProfile.upsert({
      where: { employeeId: employee.id },
      update: {},
      create: defaultProfileForEmployee(employee),
    });
    profiles.push(profile);
  }

  return profiles;
};

const buildItemData = ({ employee, profile, period, payrollRunId }) => {
  const basicSalary = roundMoney(profile.basicSalary);
  const allowance = roundMoney(profile.allowance);
  const fixedDeduction = roundMoney(profile.fixedDeduction);
  const grossPay = roundMoney(basicSalary + allowance);
  const taxDeduction = roundMoney(grossPay * TAX_RATE);
  const totalDeduction = roundMoney(taxDeduction + fixedDeduction);
  const netPay = roundMoney(grossPay - totalDeduction);

  return {
    payrollRunId,
    employeeId: employee.id,
    period,
    basicSalary,
    allowance,
    grossPay,
    taxDeduction,
    fixedDeduction,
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
  const employees = await prisma.employee.findMany({
    where: {
      OR: [
        { status: null },
        { status: { not: "Inactive" } },
      ],
    },
    orderBy: { id: "asc" },
  });

  if (!employees.length) {
    const error = new Error("No active employees found for payroll generation");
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

  const profiles = await ensurePayrollProfiles(employees);
  const profileByEmployee = new Map(profiles.map((profile) => [profile.employeeId, profile]));

  for (const employee of employees) {
    const data = buildItemData({
      employee,
      profile: profileByEmployee.get(employee.id),
      period: payrollPeriod,
      payrollRunId: run.id,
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
  generatePayroll,
  getPayrollRuns,
  getPayrollItems,
  getPayslip,
  getPayrollSummary,
  markRunPaid,
};
