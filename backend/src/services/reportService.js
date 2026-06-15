const prisma = require("../database/prisma");
const ExcelJS = require("exceljs");
const { averageWindow, getMonthPeriod } = require("./performanceService");
const { toEnterprisePdfBuffer } = require("./enterpriseReportPdf");
const settingsService = require("./settingsService");

const PEOPLE_ROLES = new Set(["admin", "hr"]);
const REPORT_TYPES = new Set(["employees", "attendance", "leave", "payroll", "lifecycle", "performance", "departments"]);
const EXPORT_FORMATS = new Set(["csv", "excel", "pdf"]);

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());

const toIso = (value) => value?.toISOString?.() || null;
const toDate = (value) => toIso(value)?.slice(0, 10) || "";
const money = (value) => Number(value || 0);
const ratingNumber = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const rating = Number(value);
  return Number.isFinite(rating) ? rating : null;
};
const currentReviewMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const getScope = async (actor) => {
  const employees = await prisma.employee.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      department: true,
      designation: true,
      status: true,
      joiningDate: true,
      lastWorkingDate: true,
      exitDate: true,
      exitReason: true,
      reportingManagerId: true,
      departmentId: true,
      designationId: true,
      createdAt: true,
    },
    orderBy: { id: "asc" },
  });

  if (isPeopleRole(actor.role)) {
    return {
      actor,
      companyWide: true,
      employeeIds: employees.map((employee) => employee.id),
      employees,
      visibleEmployees: employees,
    };
  }

  const teamIds = getTeamIds(employees, actor.id);
  const employeeIds = [actor.id, ...teamIds];

  return {
    actor,
    companyWide: false,
    employeeIds,
    employees,
    visibleEmployees: employees.filter((employee) => employeeIds.includes(employee.id)),
  };
};

const countBy = (items, keyGetter) => {
  const counts = new Map();
  items.forEach((item) => {
    const key = keyGetter(item) || "Unassigned";
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
};

const rowsFromObjects = (items, columns) => items.map((item) => (
  columns.reduce((row, column) => {
    row[column.label] = column.value(item);
    return row;
  }, {})
));

const getEmployeeReport = async (scope) => {
  const departments = countBy(scope.visibleEmployees, (employee) => employee.department);
  const statuses = countBy(scope.visibleEmployees, (employee) => employee.status || "Active");
  const rows = rowsFromObjects(scope.visibleEmployees, [
    { label: "ID", value: (employee) => employee.id },
    { label: "Name", value: (employee) => employee.name },
    { label: "Email", value: (employee) => employee.email },
    { label: "Role", value: (employee) => employee.role },
    { label: "Department", value: (employee) => employee.department || "" },
    { label: "Designation", value: (employee) => employee.designation || "" },
    { label: "Status", value: (employee) => employee.status || "Active" },
    { label: "Joining Date", value: (employee) => toDate(employee.joiningDate) },
    { label: "Last Working Date", value: (employee) => toDate(employee.lastWorkingDate) },
    { label: "Exit Date", value: (employee) => toDate(employee.exitDate) },
    { label: "Exit Reason", value: (employee) => employee.exitReason || "" },
    { label: "Reporting Manager ID", value: (employee) => employee.reportingManagerId || "" },
  ]);

  return {
    type: "employees",
    title: "Employee report",
    summary: {
      totalEmployees: scope.visibleEmployees.length,
      activeEmployees: scope.visibleEmployees.filter((employee) => (employee.status || "Active") !== "Inactive").length,
      departments: departments.length,
      managers: scope.visibleEmployees.filter((employee) => scope.employees.some((item) => item.reportingManagerId === employee.id)).length,
    },
    charts: { departments, statuses },
    rows,
  };
};

const getAttendanceReport = async (scope) => {
  const records = await prisma.attendance.findMany({
    where: { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] } },
    include: { employee: { select: { name: true, department: true } } },
    orderBy: [{ date: "desc" }, { employeeId: "asc" }],
  });

  const statuses = countBy(records, (record) => record.status);
  const rows = rowsFromObjects(records, [
    { label: "Employee", value: (record) => record.employee?.name || "" },
    { label: "Department", value: (record) => record.employee?.department || "" },
    { label: "Date", value: (record) => record.date },
    { label: "Check In", value: (record) => toIso(record.checkIn) || "" },
    { label: "Check Out", value: (record) => toIso(record.checkOut) || "" },
    { label: "Hours", value: (record) => Number(record.hours || 0).toFixed(2) },
    { label: "Status", value: (record) => record.status },
  ]);

  return {
    type: "attendance",
    title: "Attendance report",
    summary: {
      records: records.length,
      present: records.filter((record) => record.checkIn).length,
      late: records.filter((record) => record.status === "Late").length,
      totalHours: Number(records.reduce((sum, record) => sum + Number(record.hours || 0), 0).toFixed(1)),
    },
    charts: { statuses },
    rows,
  };
};

const getLeaveReport = async (scope) => {
  const requests = await prisma.leaveRequest.findMany({
    where: { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] } },
    include: {
      employee: { select: { name: true, department: true } },
      approver: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  const statuses = countBy(requests, (request) => request.status);
  const byType = countBy(requests, (request) => request.type);
  const rows = rowsFromObjects(requests, [
    { label: "Employee", value: (request) => request.employee?.name || "" },
    { label: "Department", value: (request) => request.employee?.department || "" },
    { label: "Type", value: (request) => request.type },
    { label: "Start Date", value: (request) => toDate(request.startDate) },
    { label: "End Date", value: (request) => toDate(request.endDate) },
    { label: "Days", value: (request) => request.days },
    { label: "Status", value: (request) => request.status },
    { label: "Approver", value: (request) => request.approver?.name || "" },
    { label: "Reason", value: (request) => request.reason },
  ]);

  return {
    type: "leave",
    title: "Leave report",
    summary: {
      requests: requests.length,
      pending: requests.filter((request) => request.status === "Pending").length,
      approvedDays: requests.filter((request) => request.status === "Approved").reduce((sum, request) => sum + request.days, 0),
      rejected: requests.filter((request) => request.status === "Rejected").length,
    },
    charts: { statuses, byType },
    rows,
  };
};

const getPayrollReport = async (scope) => {
  const where = scope.companyWide ? {} : { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] } };
  const items = await prisma.payrollItem.findMany({
    where,
    include: {
      employee: { select: { name: true, department: true, designation: true } },
      payrollRun: { select: { status: true, generatedAt: true, paidAt: true } },
    },
    orderBy: [{ period: "desc" }, { employeeId: "asc" }],
  });

  const rows = rowsFromObjects(items, [
    { label: "Period", value: (item) => item.period },
    { label: "Employee", value: (item) => item.employee?.name || "" },
    { label: "Department", value: (item) => item.employee?.department || "" },
    { label: "Designation", value: (item) => item.employee?.designation || "" },
    { label: "Gross Pay", value: (item) => money(item.grossPay).toFixed(2) },
    { label: "Employment Days", value: (item) => money(item.employmentDays).toFixed(2) },
    { label: "Employment Proration", value: (item) => money(item.employmentProrationDeduction).toFixed(2) },
    { label: "LOP Deduction", value: (item) => money(item.lopDeduction).toFixed(2) },
    { label: "Absence Deduction", value: (item) => money(item.absenceDeduction).toFixed(2) },
    { label: "Deductions", value: (item) => money(item.totalDeduction).toFixed(2) },
    { label: "Net Pay", value: (item) => money(item.netPay).toFixed(2) },
    { label: "Status", value: (item) => item.status },
  ]);

  return {
    type: "payroll",
    title: "Payroll report",
    summary: {
      payslips: items.length,
      grossTotal: money(items.reduce((sum, item) => sum + money(item.grossPay), 0)),
      deductionTotal: money(items.reduce((sum, item) => sum + money(item.totalDeduction), 0)),
      netTotal: money(items.reduce((sum, item) => sum + money(item.netPay), 0)),
    },
    charts: {
      statuses: countBy(items, (item) => item.status),
      periods: countBy(items, (item) => item.period),
    },
    rows,
  };
};

const getLifecycleReport = async (scope) => {
  const processes = await prisma.lifecycleProcess.findMany({
    where: { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] }, status: { not: "Cancelled" } },
    include: {
      employee: { select: { name: true, department: true, designation: true } },
      template: { select: { name: true } },
      tasks: true,
    },
    orderBy: [{ startDate: "desc" }, { id: "desc" }],
  });

  const rows = rowsFromObjects(processes, [
    { label: "Type", value: (process) => process.type },
    { label: "Employee", value: (process) => process.employee?.name || "" },
    { label: "Department", value: (process) => process.employee?.department || "" },
    { label: "Checklist", value: (process) => process.template?.name || "" },
    { label: "Start Date", value: (process) => toDate(process.startDate) },
    { label: "Target Date", value: (process) => toDate(process.targetDate) },
    { label: "Status", value: (process) => process.status },
    { label: "Checklist Items", value: (process) => process.tasks.length },
    { label: "Completed Items", value: (process) => process.tasks.filter((task) => task.status === "Completed").length },
    { label: "Required Document Items", value: (process) => process.tasks.filter((task) => task.required && task.requiresDocument).length },
  ]);

  return {
    type: "lifecycle",
    title: "Onboarding and offboarding checklist report",
    summary: {
      checklists: processes.length,
      onboarding: processes.filter((process) => process.type === "onboarding").length,
      offboarding: processes.filter((process) => process.type === "offboarding").length,
      completed: processes.filter((process) => process.status === "Completed").length,
    },
    charts: {
      types: countBy(processes, (process) => process.type),
      statuses: countBy(processes, (process) => process.status),
    },
    rows,
  };
};

const getPerformanceReport = async (scope, query = {}) => {
  const period = getMonthPeriod(query.month);
  const reportPeriod = ["monthly", "quarterly", "half-yearly"].includes(query.period) ? query.period : "monthly";
  const windowMonths = reportPeriod === "quarterly" ? 3 : reportPeriod === "half-yearly" ? 6 : 1;
  const start = new Date(period.periodStart);
  start.setUTCMonth(start.getUTCMonth() - windowMonths + 1);
  const startMonth = `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, "0")}`;
  const accessWhere = scope.companyWide
    ? {}
    : { OR: [{ employeeId: { in: scope.employeeIds } }, { managerId: scope.actor.id }] };
  const reviews = await prisma.performanceReview.findMany({
    where: {
      ...accessWhere,
      reviewMonth: reportPeriod === "monthly"
        ? period.reviewMonth
        : { gte: startMonth, lte: period.reviewMonth },
      ...(reportPeriod === "monthly" ? {} : { status: { in: ["Submitted", "Shared", "Acknowledged"] } }),
    },
    include: {
      employee: { select: { id: true, name: true, department: true, departmentId: true, designation: true, joiningDate: true } },
      manager: { select: { name: true } },
      parameterRatings: {
        include: { parameter: { select: { name: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: [{ reviewMonth: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
  });

  const snapshotEmployee = (review) => review.employeeSnapshot || review.employee || {};
  const snapshotManager = (review) => review.managerSnapshot || review.manager || {};
  const filtered = reviews.filter((review) => {
    const employee = snapshotEmployee(review);
    const manager = snapshotManager(review);
    if (query.employeeId && Number(query.employeeId) !== Number(employee.id)) return false;
    if (query.departmentId && Number(query.departmentId) !== Number(employee.departmentId)) return false;
    if (query.managerId && Number(query.managerId) !== Number(manager.id)) return false;
    if (query.status && query.status !== review.status) return false;
    const eligibility = averageWindow(employee.joiningDate, period.periodEnd);
    if (reportPeriod === "quarterly" && eligibility.months !== 3) return false;
    if (reportPeriod === "half-yearly" && eligibility.months !== 6) return false;
    return true;
  });
  const grouped = new Map();
  filtered.forEach((review) => {
    const employee = snapshotEmployee(review);
    const key = Number(employee.id) || `deleted-${review.id}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(review);
  });
  const reportItems = reportPeriod === "monthly"
    ? filtered.map((review) => ({ review, reviews: [review], score: ratingNumber(review.managerRating) }))
    : Array.from(grouped.values()).map((items) => {
      const values = items.map((item) => ratingNumber(item.managerRating)).filter((rating) => rating > 0);
      return {
        review: items[0],
        reviews: items,
        score: values.length ? Number((values.reduce((sum, rating) => sum + rating, 0) / values.length).toFixed(2)) : 0,
      };
    });
  const ratings = reportItems.map((item) => item.score).filter((rating) => rating > 0);
  const submitted = filtered.filter((review) => ["Submitted", "Shared", "Acknowledged"].includes(review.status));
  const shared = filtered.filter((review) => ["Shared", "Acknowledged"].includes(review.status));
  const rows = rowsFromObjects(reportItems, [
    { label: "Period", value: (item) => reportPeriod === "monthly" ? item.review.reviewMonth : `${startMonth} to ${period.reviewMonth}` },
    { label: "Employee", value: (item) => snapshotEmployee(item.review).name || "" },
    { label: "Department", value: (item) => snapshotEmployee(item.review).department || "" },
    { label: "Designation", value: (item) => snapshotEmployee(item.review).designation || "" },
    { label: "Manager", value: (item) => snapshotManager(item.review).name || "" },
    { label: "Months Included", value: (item) => item.reviews.length },
    { label: "Status", value: (item) => reportPeriod === "monthly" ? item.review.status : "Finalized" },
    { label: "Rating", value: (item) => item.score > 0 ? item.score.toFixed(2) : "N/A" },
    { label: "Parameter Ratings", value: (item) => (item.review.parameterRatings || [])
      .map((rating) => `${rating.parameterNameSnapshot || rating.parameter?.name || "Parameter"}: ${Number(rating.rating).toFixed(2)}`)
      .join("; ") },
    { label: "Strengths", value: (item) => item.review.strengths || "" },
    { label: "Areas for Improvement", value: (item) => item.review.improvementAreas || "" },
    { label: "Remarks", value: (item) => item.review.managerFeedback || "" },
    { label: "Shared Status", value: (item) => item.review.sharedWithEmployee ? "Shared" : "Not Shared" },
    { label: "Updated At", value: (item) => toIso(item.review.updatedAt) || "" },
  ]);

  return {
    type: "performance",
    title: `${reportPeriod[0].toUpperCase()}${reportPeriod.slice(1)} performance evaluation report`,
    summary: {
      evaluations: reportItems.length,
      submitted: submitted.length,
      shared: shared.length,
      pending: reportPeriod === "monthly" ? Math.max(0, filtered.length - submitted.length) : 0,
      averageRating: ratings.length ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(2)) : 0,
    },
    charts: { statuses: countBy(filtered, (review) => review.status) },
    rows,
  };
};

const getDepartmentReport = async (scope) => {
  const departments = await prisma.department.findMany({
    include: {
      head: { select: { name: true } },
      employees: { select: { id: true, status: true, designation: true } },
      designations: { select: { id: true } },
    },
    orderBy: { name: "asc" },
  });

  const visibleEmployeeIds = new Set(scope.employeeIds);
  const scopedDepartments = departments.map((department) => {
    const employees = scope.companyWide ? department.employees : department.employees.filter((employee) => visibleEmployeeIds.has(employee.id));
    return { ...department, employees };
  }).filter((department) => scope.companyWide || department.employees.length);

  const rows = rowsFromObjects(scopedDepartments, [
    { label: "Department", value: (department) => department.name },
    { label: "Head", value: (department) => department.head?.name || "" },
    { label: "Employees", value: (department) => department.employees.length },
    { label: "Active Employees", value: (department) => department.employees.filter((employee) => (employee.status || "Active") !== "Inactive").length },
    { label: "Designations", value: (department) => department.designations.length },
  ]);

  return {
    type: "departments",
    title: "Department summary",
    summary: {
      departments: scopedDepartments.length,
      employees: scopedDepartments.reduce((sum, department) => sum + department.employees.length, 0),
      withHeads: scopedDepartments.filter((department) => department.headId).length,
      designations: scopedDepartments.reduce((sum, department) => sum + department.designations.length, 0),
    },
    charts: { headcount: scopedDepartments.map((department) => ({ name: department.name, value: department.employees.length })) },
    rows,
  };
};

const getReport = async ({ actor, type, query = {} }) => {
  const normalizedType = String(type || "employees").toLowerCase();
  if (normalizedType === "payroll" && String(actor.role || "").toLowerCase() === "admin") {
    const error = new Error("Administrators cannot access payroll reports");
    error.statusCode = 403;
    throw error;
  }
  if (!REPORT_TYPES.has(normalizedType)) {
    const error = new Error("Report type is not supported");
    error.statusCode = 400;
    throw error;
  }

  const scope = await getScope(actor);
  const handlers = {
    employees: getEmployeeReport,
    attendance: getAttendanceReport,
    leave: getLeaveReport,
    payroll: getPayrollReport,
    lifecycle: getLifecycleReport,
    performance: getPerformanceReport,
    departments: getDepartmentReport,
  };

  const report = await handlers[normalizedType](scope, query);
  return {
    ...report,
    generatedAt: new Date().toISOString(),
    scope: scope.companyWide ? "company" : "self-and-team",
  };
};

const getReportDashboard = async ({ actor }) => {
  const scope = await getScope(actor);
  const payrollAllowed = String(actor.role || "").toLowerCase() !== "admin";
  const [
    attendanceCount,
    pendingLeaves,
    payrollRun,
    lifecycleCount,
    performanceCount,
  ] = await Promise.all([
    prisma.attendance.count({ where: { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] } } }),
    prisma.leaveRequest.count({ where: { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] }, status: "Pending" } }),
    payrollAllowed
      ? prisma.payrollRun.findFirst({ orderBy: [{ period: "desc" }, { id: "desc" }] })
      : Promise.resolve(null),
    prisma.lifecycleProcess.count({ where: { employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] }, status: { not: "Cancelled" } } }),
    prisma.performanceReview.count({
      where: {
        employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] },
        reviewMonth: currentReviewMonth(),
      },
    }),
  ]);

  return {
    scope: scope.companyWide ? "company" : "self-and-team",
    widgets: [
      { id: "employees", label: "Employee reports", value: scope.visibleEmployees.length, href: "/reports?type=employees" },
      { id: "attendance", label: "Attendance records", value: attendanceCount, href: "/reports?type=attendance" },
      { id: "leave", label: "Pending leave", value: pendingLeaves, href: "/reports?type=leave" },
      payrollAllowed
        ? { id: "payroll", label: "Latest payroll", value: payrollRun?.period || "None", href: "/reports?type=payroll" }
        : null,
      { id: "lifecycle", label: "Lifecycle checklists", value: lifecycleCount, href: "/reports?type=lifecycle" },
      { id: "performance", label: "Performance evaluations", value: performanceCount, href: "/reports?type=performance" },
    ].filter(Boolean),
    shortcuts: Array.from(REPORT_TYPES)
      .filter((type) => payrollAllowed || type !== "payroll")
      .map((type) => ({ type, label: `${type[0].toUpperCase()}${type.slice(1)} report` })),
  };
};

const escapeCsvValue = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const toCsv = (rows) => {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  return [
    headers.map(escapeCsvValue).join(","),
    ...rows.map((row) => headers.map((header) => escapeCsvValue(row[header])).join(",")),
  ].join("\n");
};

const columnLetter = (index) => {
  let column = "";
  let value = index;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    column = String.fromCharCode(65 + remainder) + column;
    value = Math.floor((value - remainder) / 26);
  }
  return column;
};

const isDateColumn = (header) => /\b(date|at|check in|check out|generated)\b/i.test(header);
const isCurrencyColumn = (header) => /\b(pay|salary|deduction|net|gross|amount|total|allowance)\b/i.test(header);
const isDecimalColumn = (header) => /\b(hours|rating|days|employees|items|completed|payslips|records|requests)\b/i.test(header);

const parseExcelValue = (header, value) => {
  if (value === null || value === undefined || value === "") return null;
  if (isDateColumn(header)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date;
  }
  if (typeof value === "number") return value;
  if ((isCurrencyColumn(header) || isDecimalColumn(header)) && /^-?\d+(\.\d+)?$/.test(String(value).trim())) {
    return Number(value);
  }
  return value;
};

const displayLength = (value) => {
  if (value === null || value === undefined) return 0;
  if (value instanceof Date) return 19;
  return String(value).length;
};

const applyColumnFormats = (worksheet, headers) => {
  headers.forEach((header, index) => {
    const column = worksheet.getColumn(index + 1);
    if (isDateColumn(header)) {
      column.numFmt = /\bat\b|check in|check out|generated/i.test(header) ? "dd-mmm-yyyy hh:mm" : "dd-mmm-yyyy";
    } else if (isCurrencyColumn(header)) {
      column.numFmt = "#,##0.00";
    } else if (isDecimalColumn(header)) {
      column.numFmt = "0.00";
    }
  });
};

const buildExcelWorkbook = async (report) => {
  const settings = await settingsService.getSettings().catch(() => null);
  const companyName = settings?.company?.legalName || settings?.company?.name || "Futurrizon HRMS";
  const generatedAt = new Date(report.generatedAt || Date.now());
  const headers = Object.keys(report.rows[0] || {});
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Report");
  const lastColumn = Math.max(headers.length, 1);
  const lastColumnLetter = columnLetter(lastColumn);
  const headerRowNumber = 6;

  workbook.creator = "Futurrizon HRMS";
  workbook.lastModifiedBy = "Futurrizon HRMS";
  workbook.created = generatedAt;
  workbook.modified = new Date();
  workbook.subject = report.title;
  workbook.title = report.title;
  workbook.company = companyName;

  worksheet.mergeCells(`A1:${lastColumnLetter}1`);
  worksheet.mergeCells(`A2:${lastColumnLetter}2`);
  worksheet.mergeCells(`A3:${lastColumnLetter}3`);
  worksheet.mergeCells(`A4:${lastColumnLetter}4`);

  worksheet.getCell("A1").value = companyName;
  worksheet.getCell("A2").value = report.title;
  worksheet.getCell("A3").value = `Generated: ${generatedAt.toISOString()}`;
  worksheet.getCell("A4").value = `Scope: ${report.scope || "report"}`;

  worksheet.getRow(1).font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
  worksheet.getRow(2).font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
  worksheet.getRow(3).font = { size: 10, color: { argb: "FFE5E7EB" } };
  worksheet.getRow(4).font = { size: 10, color: { argb: "FFE5E7EB" } };
  [1, 2, 3, 4].forEach((rowNumber) => {
    const row = worksheet.getRow(rowNumber);
    row.height = rowNumber === 1 ? 24 : 18;
    row.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14213D" } };
      cell.alignment = { vertical: "middle" };
    });
  });

  const headerRow = worksheet.getRow(headerRowNumber);
  headerRow.values = [undefined, ...headers];
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD9E2F1" } },
      bottom: { style: "thin", color: { argb: "FFD9E2F1" } },
      left: { style: "thin", color: { argb: "FFD9E2F1" } },
      right: { style: "thin", color: { argb: "FFD9E2F1" } },
    };
  });

  report.rows.forEach((row) => {
    worksheet.addRow(headers.map((header) => parseExcelValue(header, row[header])));
  });

  applyColumnFormats(worksheet, headers);

  headers.forEach((header, index) => {
    const column = worksheet.getColumn(index + 1);
    const maxLength = Math.max(
      displayLength(header),
      ...report.rows.map((row) => displayLength(row[header]))
    );
    column.width = Math.min(Math.max(maxLength + 2, 12), 42);
  });

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber <= headerRowNumber) return;
    row.eachCell((cell) => {
      cell.alignment = { vertical: "top", wrapText: true };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
    });
  });

  worksheet.views = [{ state: "frozen", ySplit: headerRowNumber }];
  if (headers.length) {
    worksheet.autoFilter = `A${headerRowNumber}:${lastColumnLetter}${headerRowNumber}`;
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
};

const buildExport = async ({ actor, type, format, query = {} }) => {
  const normalizedFormat = String(format || "csv").toLowerCase();
  if (!EXPORT_FORMATS.has(normalizedFormat)) {
    const error = new Error("Export format must be csv, excel, or pdf");
    error.statusCode = 400;
    throw error;
  }

  const report = await getReport({ actor, type, query });
  const baseName = `${report.type}-report-${new Date().toISOString().slice(0, 10)}`;

  if (normalizedFormat === "excel") {
    return {
      buffer: await buildExcelWorkbook(report),
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: `${baseName}.xlsx`,
    };
  }

  if (normalizedFormat === "pdf") {
    return {
      buffer: await toEnterprisePdfBuffer(report),
      contentType: "application/pdf",
      filename: `${baseName}.pdf`,
    };
  }

  return {
    buffer: Buffer.from(toCsv(report.rows), "utf8"),
    contentType: "text/csv; charset=utf-8",
    filename: `${baseName}.csv`,
  };
};

module.exports = {
  buildExport,
  getReport,
  getReportDashboard,
  REPORT_TYPES,
};
