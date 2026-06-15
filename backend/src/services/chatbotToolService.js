const attendanceService = require("./attendanceService");
const departmentService = require("./departmentService");
const employeeService = require("./employeeService");
const leaveService = require("./leaveService");
const payrollService = require("./payrollService");

const PEOPLE_ROLES = new Set(["admin", "hr"]);

const normalizeRole = (role) => String(role || "employee").trim().toLowerCase();
const isPeopleRole = (actor) => PEOPLE_ROLES.has(normalizeRole(actor?.role));
const isManager = (actor) => !isPeopleRole(actor) && Number(actor?.directReportsCount || 0) > 0;

const forbidden = (message = "You do not have permission to use this chatbot tool") => {
  const error = new Error(message);
  error.statusCode = 403;
  return error;
};

const countBy = (items, key) => items.reduce((counts, item) => {
  const value = item[key] || "Unknown";
  counts[value] = (counts[value] || 0) + 1;
  return counts;
}, {});

const getMyProfile = async (actor) => {
  const employee = await employeeService.getEmployeeById(actor.id);
  if (!employee) {
    const error = new Error("Employee profile not found");
    error.statusCode = 404;
    throw error;
  }

  return {
    name: employee.name,
    email: employee.email,
    phone: employee.phone,
    department: employee.department,
    designation: employee.designation,
    joiningDate: employee.joiningDate,
    status: employee.status,
    reportingManagerName: employee.reportingManagerName,
  };
};

const getMyAttendance = async (actor) => {
  const records = (await attendanceService.getHistory({ actor }))
    .filter((record) => Number(record.employeeId) === Number(actor.id));

  return {
    totalRecords: records.length,
    statusCounts: countBy(records, "status"),
    recentAttendance: records.slice(0, 10),
  };
};

const getMyLeaves = async (actor) => {
  const requests = (await leaveService.getLeaveRequests({
    role: actor.role,
    employeeId: actor.id,
  })).filter((request) => Number(request.employeeId) === Number(actor.id));

  return {
    totalRequests: requests.length,
    statusCounts: countBy(requests, "status"),
    recentLeaves: requests.slice(0, 10),
  };
};

const getMyPayroll = async (actor) => {
  if (normalizeRole(actor.role) === "admin") {
    throw forbidden("Administrators cannot access payroll");
  }

  const items = (await payrollService.getPayrollItems({ actor }))
    .filter((item) => Number(item.employeeId) === Number(actor.id));
  const latest = items[0];

  return {
    payrollAvailable: items.length > 0,
    latestPayroll: latest ? {
      period: latest.period,
      periodLabel: latest.periodLabel,
      currency: "INR",
      basicSalary: latest.basicSalary,
      allowance: latest.allowance,
      gross: latest.gross,
      totalDeduction: latest.totalDeduction,
      net: latest.net,
      status: latest.status,
      paidAt: latest.paidAt,
    } : null,
  };
};

const getTeamAttendance = async (actor) => {
  if (!isManager(actor)) throw forbidden("Team attendance is available to managers only");

  const records = (await attendanceService.getHistory({ actor }))
    .filter((record) => Number(record.employeeId) !== Number(actor.id));

  return {
    totalRecords: records.length,
    statusCounts: countBy(records, "status"),
    recentTeamAttendance: records.slice(0, 25),
  };
};

const getPendingApprovals = async (actor) => {
  if (!isManager(actor)) throw forbidden("Pending approvals are available to managers only");

  const requests = (await leaveService.getLeaveRequests({
    role: actor.role,
    employeeId: actor.id,
  })).filter((request) => (
    request.status === "Pending"
    && Number(request.pendingApproverId) === Number(actor.id)
  ));

  return {
    pendingCount: requests.length,
    pendingApprovals: requests.slice(0, 25),
  };
};

const getEmployeeCount = async (actor) => {
  if (!isPeopleRole(actor)) throw forbidden();
  const employees = await employeeService.getEmployees();

  return {
    employeeCount: employees.length,
    activeEmployeeCount: employees.filter((employee) => employee.status === "Active").length,
  };
};

const getDepartmentSummary = async (actor) => {
  if (!isPeopleRole(actor)) throw forbidden();
  const departments = await departmentService.getDepartments();

  return {
    departmentCount: departments.length,
    departments: departments.map((department) => ({
      name: department.name,
      headName: department.headName,
      employeeCount: department.employeeCount,
      designationCount: department.designationCount,
    })),
  };
};

const getBasicPayrollSummary = async (actor) => {
  if (normalizeRole(actor.role) !== "hr") {
    throw forbidden("Company payroll summary is available to HR only");
  }

  const summary = await payrollService.getPayrollSummary({ actor });
  return {
    period: summary.currentRun?.period || null,
    status: summary.currentRun?.status || null,
    employeeCount: summary.currentPayroll.length,
    grossTotal: summary.totals.gross,
    deductionTotal: summary.totals.tax,
    netTotal: summary.totals.net,
  };
};

const TOOL_REGISTRY = {
  getMyProfile: {
    description: "Get the signed-in employee's own HR profile.",
    label: "My profile",
    prompt: "Show my profile",
    execute: getMyProfile,
  },
  getMyAttendance: {
    description: "Get only the signed-in employee's own attendance summary and recent records.",
    label: "My attendance",
    prompt: "Show my attendance",
    execute: getMyAttendance,
  },
  getMyLeaves: {
    description: "Get only the signed-in employee's own leave requests.",
    label: "My leave",
    prompt: "Show my leave requests",
    execute: getMyLeaves,
  },
  getMyPayroll: {
    description: "Get only the signed-in employee's own latest payroll record.",
    label: "My payroll",
    prompt: "Show my latest payroll",
    execute: getMyPayroll,
  },
  getTeamAttendance: {
    description: "Get attendance for employees in the signed-in manager's reporting hierarchy.",
    label: "Team attendance",
    prompt: "Show my team's attendance",
    execute: getTeamAttendance,
  },
  getPendingApprovals: {
    description: "Get leave requests currently awaiting the signed-in manager's approval.",
    label: "Pending approvals",
    prompt: "Show my pending approvals",
    execute: getPendingApprovals,
  },
  getEmployeeCount: {
    description: "Get company employee counts. Available only to HR and administrators.",
    label: "Employee count",
    prompt: "How many employees are there?",
    execute: getEmployeeCount,
  },
  getDepartmentSummary: {
    description: "Get company department counts and heads. Available only to HR and administrators.",
    label: "Departments",
    prompt: "Show the department summary",
    execute: getDepartmentSummary,
  },
  getBasicPayrollSummary: {
    description: "Get a basic company payroll total for the latest period. Available only to HR.",
    label: "Payroll summary",
    prompt: "Show the basic payroll summary",
    execute: getBasicPayrollSummary,
  },
};

const getAllowedToolNames = (actor) => {
  const names = ["getMyProfile", "getMyAttendance", "getMyLeaves"];

  if (normalizeRole(actor?.role) !== "admin") names.push("getMyPayroll");
  if (isManager(actor)) names.push("getTeamAttendance", "getPendingApprovals");
  if (isPeopleRole(actor)) names.push("getEmployeeCount", "getDepartmentSummary");
  if (normalizeRole(actor?.role) === "hr") names.push("getBasicPayrollSummary");

  return names;
};

const getCapabilities = (actor) => getAllowedToolNames(actor).map((name) => ({
  name,
  label: TOOL_REGISTRY[name].label,
  prompt: TOOL_REGISTRY[name].prompt,
}));

const getOllamaTools = (actor) => getAllowedToolNames(actor).map((name) => ({
  type: "function",
  function: {
    name,
    description: TOOL_REGISTRY[name].description,
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
}));

const executeTool = async ({ actor, name }) => {
  if (!getAllowedToolNames(actor).includes(name) || !TOOL_REGISTRY[name]) {
    throw forbidden();
  }

  return TOOL_REGISTRY[name].execute(actor);
};

module.exports = {
  executeTool,
  getAllowedToolNames,
  getCapabilities,
  getOllamaTools,
};
