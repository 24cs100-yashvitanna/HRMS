const prisma = require("../database/prisma");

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

const getPerformanceReport = async (scope) => {
  const reviews = await prisma.performanceReview.findMany({
    where: {
      employeeId: { in: scope.employeeIds.length ? scope.employeeIds : [-1] },
      reviewMonth: currentReviewMonth(),
    },
    include: {
      employee: { select: { id: true, name: true, department: true, designation: true, joiningDate: true } },
      manager: { select: { name: true } },
      parameterRatings: {
        include: { parameter: { select: { name: true } } },
        orderBy: { parameterId: "asc" },
      },
    },
    orderBy: [{ reviewMonth: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
  });

  const ratings = reviews.map((review) => ratingNumber(review.managerRating)).filter((rating) => rating > 0);
  const submitted = reviews.filter((review) => ["Submitted", "Shared", "Completed"].includes(review.status));
  const shared = reviews.filter((review) => review.sharedWithEmployee || ["Shared", "Completed"].includes(review.status));
  const averageForWindow = async (review) => {
    const joiningDate = review.employee?.joiningDate ? new Date(review.employee.joiningDate) : null;
    const experienceMonths = joiningDate
      ? Math.max(0, (new Date().getFullYear() - joiningDate.getFullYear()) * 12 + (new Date().getMonth() - joiningDate.getMonth()))
      : 0;
    const months = experienceMonths >= 24 ? 3 : 6;
    const history = await prisma.performanceReview.findMany({
      where: {
        employeeId: review.employee?.id,
        managerRating: { not: null },
      },
      orderBy: [{ reviewMonth: "desc" }, { id: "desc" }],
      take: months,
    });
    const employeeRatings = history
      .map((item) => ratingNumber(item.managerRating))
      .filter((rating) => rating > 0);

    return employeeRatings.length
      ? Number((employeeRatings.reduce((sum, rating) => sum + rating, 0) / employeeRatings.length).toFixed(2))
      : "";
  };
  const scoreEntries = await Promise.all(reviews.map(async (review) => [review.id, await averageForWindow(review)]));
  const calculatedScores = new Map(scoreEntries);

  const rows = rowsFromObjects(reviews, [
    { label: "Review Month", value: (review) => review.reviewMonth || "" },
    { label: "Employee", value: (review) => review.employee?.name || "" },
    { label: "Department", value: (review) => review.employee?.department || "" },
    { label: "Designation", value: (review) => review.employee?.designation || "" },
    { label: "Manager", value: (review) => review.manager?.name || "" },
    { label: "Status", value: (review) => review.status },
    { label: "Rating", value: (review) => {
      const rating = ratingNumber(review.managerRating);
      return rating === null ? "" : rating.toFixed(2);
    } },
    { label: "Parameter Ratings", value: (review) => (review.parameterRatings || [])
      .map((item) => `${item.parameter?.name || "Parameter"}: ${Number(item.rating).toFixed(2)}`)
      .join("; ") },
    { label: "Quarterly/Half-Yearly Score", value: (review) => calculatedScores.get(review.id) || "" },
    { label: "Strengths", value: (review) => review.strengths || "" },
    { label: "Areas for Improvement", value: (review) => review.improvementAreas || "" },
    { label: "Feedback", value: (review) => review.managerFeedback || "" },
    { label: "Action Items", value: (review) => review.actionItems || "" },
    { label: "Shared Status", value: (review) => review.sharedWithEmployee ? "Shared" : "Not Shared" },
    { label: "Updated At", value: (review) => toIso(review.updatedAt) || "" },
  ]);

  return {
    type: "performance",
    title: "Monthly performance evaluation report",
    summary: {
      evaluations: reviews.length,
      submitted: submitted.length,
      shared: shared.length,
      pending: Math.max(0, reviews.length - submitted.length),
      averageRating: ratings.length ? Number((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length).toFixed(2)) : 0,
    },
    charts: { statuses: countBy(reviews, (review) => review.status) },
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

const getReport = async ({ actor, type }) => {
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

  const report = await handlers[normalizedType](scope);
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

const escapeHtml = (value) => String(value ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

const toExcelHtml = (report) => {
  const headers = Object.keys(report.rows[0] || {});
  const head = headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("");
  const body = report.rows.map((row) => `<tr>${headers.map((header) => `<td>${escapeHtml(row[header])}</td>`).join("")}</tr>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8" /></head><body><h1>${escapeHtml(report.title)}</h1><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
};

const pdfEscape = (value) => String(value ?? "").replace(/[\\()]/g, "\\$&");

const toPdfBuffer = (report) => {
  const lines = [
    report.title,
    `Generated: ${report.generatedAt}`,
    `Scope: ${report.scope}`,
    "",
    ...Object.entries(report.summary || {}).map(([key, value]) => `${key}: ${value}`),
    "",
    ...report.rows.slice(0, 32).map((row) => Object.values(row).slice(0, 5).join(" | ")),
  ].slice(0, 48);
  const text = lines.map((line, index) => `BT /F1 9 Tf 40 ${760 - index * 14} Td (${pdfEscape(line)}) Tj ET`).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
  ];
  let offset = "%PDF-1.4\n".length;
  const body = objects.map((object, index) => {
    const chunk = `${index + 1} 0 obj\n${object}\nendobj\n`;
    const currentOffset = offset;
    offset += Buffer.byteLength(chunk);
    return { chunk, offset: currentOffset };
  });
  const xrefOffset = offset;
  const xref = [
    "xref",
    `0 ${objects.length + 1}`,
    "0000000000 65535 f ",
    ...body.map((entry) => `${String(entry.offset).padStart(10, "0")} 00000 n `),
    "trailer",
    `<< /Size ${objects.length + 1} /Root 1 0 R >>`,
    "startxref",
    String(xrefOffset),
    "%%EOF",
  ].join("\n");

  return Buffer.from(`%PDF-1.4\n${body.map((entry) => entry.chunk).join("")}${xref}`);
};

const buildExport = async ({ actor, type, format }) => {
  const normalizedFormat = String(format || "csv").toLowerCase();
  if (!EXPORT_FORMATS.has(normalizedFormat)) {
    const error = new Error("Export format must be csv, excel, or pdf");
    error.statusCode = 400;
    throw error;
  }

  const report = await getReport({ actor, type });
  const baseName = `${report.type}-report-${new Date().toISOString().slice(0, 10)}`;

  if (normalizedFormat === "excel") {
    return {
      buffer: Buffer.from(toExcelHtml(report), "utf8"),
      contentType: "application/vnd.ms-excel",
      filename: `${baseName}.xls`,
    };
  }

  if (normalizedFormat === "pdf") {
    return {
      buffer: toPdfBuffer(report),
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
