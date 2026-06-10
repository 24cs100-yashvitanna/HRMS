const prisma = require("../database/prisma");
const announcementService = require("./announcementService");
const policyDocumentService = require("./policyService");
const onboardingService = require("./onboardingService");
const activityService = require("./activityService");
const performanceService = require("./performanceService");
const reportService = require("./reportService");
const leaveService = require("./leaveService");

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const TIME_FORMAT = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const isPeopleRole = (role) => role === "admin" || role === "hr";

const toDateKey = (date = new Date()) => date.toISOString().slice(0, 10);

const startOfMonth = (date = new Date()) => new Date(date.getFullYear(), date.getMonth(), 1);

const addMonths = (date, months) => new Date(date.getFullYear(), date.getMonth() + months, 1);

const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const monthLabel = (date) => date.toLocaleString("en-US", { month: "short" });

const formatTime = (value) => {
  if (!value) return null;
  return TIME_FORMAT.format(new Date(value));
};

const emptyAttendanceSummary = (total = 0) => ({
  total,
  present: 0,
  late: 0,
  checkedOut: 0,
  onLeave: 0,
  absent: total,
});

const publicEmployeeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  designation: true,
  avatar: true,
  joiningDate: true,
  status: true,
  departmentId: true,
  designationId: true,
  reportingManagerId: true,
  createdAt: true,
  jobDesignation: {
    select: {
      isManager: true,
    },
  },
};

const mapEmployee = (employee) => ({
  id: employee.id,
  name: employee.name,
  email: employee.email,
  role: employee.role,
  department: employee.department,
  designation: employee.designation,
  avatar: employee.avatar,
  joiningDate: employee.joiningDate,
  status: employee.status,
  departmentId: employee.departmentId,
  designationId: employee.designationId,
  reportingManagerId: employee.reportingManagerId,
  createdAt: employee.createdAt,
  isManager: Boolean(employee.jobDesignation?.isManager),
});

const mapLeave = (request) => ({
  id: request.id,
  employeeId: request.employeeId,
  employeeName: request.employee?.name || "Employee",
  avatar: request.employee?.avatar || null,
  department: request.employee?.department || null,
  type: request.type,
  startDate: toDateKey(request.startDate),
  endDate: toDateKey(request.endDate),
  days: request.days,
  reason: request.reason,
  status: request.status,
  approverName: request.approver?.name || null,
  createdAt: request.createdAt.toISOString(),
});

const mapAttendanceRecord = (record) => ({
  id: record.id,
  employeeId: record.employeeId,
  employeeName: record.employee?.name || null,
  avatar: record.employee?.avatar || null,
  department: record.employee?.department || null,
  date: record.date,
  checkIn: formatTime(record.checkIn),
  checkOut: formatTime(record.checkOut),
  hours: Number(record.hours || 0),
  status: record.status,
});

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const buildAttendanceSummary = ({ employees, attendance, approvedLeaves }) => {
  const total = employees.length;
  const summary = emptyAttendanceSummary(total);
  const employeeIds = new Set(employees.map((employee) => employee.id));
  const leaveEmployeeIds = new Set(approvedLeaves.map((request) => request.employeeId).filter((id) => employeeIds.has(id)));

  summary.onLeave = leaveEmployeeIds.size;
  summary.present = attendance.filter((record) => record.checkIn).length;
  summary.late = attendance.filter((record) => record.status === "Late").length;
  summary.checkedOut = attendance.filter((record) => record.checkOut).length;
  summary.absent = Math.max(0, total - summary.present - summary.onLeave);

  return summary;
};

const buildAttendanceTrend = ({ attendance, months }) => {
  const buckets = new Map(
    months.map((date) => [
      monthKey(date),
      {
        month: monthLabel(date),
        present: 0,
        late: 0,
        absent: 0,
      },
    ])
  );

  attendance.forEach((record) => {
    const date = new Date(`${record.date}T00:00:00.000Z`);
    const bucket = buckets.get(monthKey(date));
    if (!bucket) return;

    if (record.checkIn) bucket.present += 1;
    if (record.status === "Late") bucket.late += 1;
    if (record.status === "Absent") bucket.absent += 1;
  });

  return Array.from(buckets.values());
};

const getRecentLeaves = async (where) => {
  const requests = await prisma.leaveRequest.findMany({
    where,
    include: {
      employee: {
        select: {
          name: true,
          avatar: true,
          department: true,
        },
      },
      approver: {
        select: {
          name: true,
        },
      },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 5,
  });

  return requests.map(mapLeave);
};

const moneyNumber = (value) => Number(value || 0);

const buildPayrollTrend = (runs) => runs.map((run) => ({
  month: monthLabel(new Date(`${run.period}-01T00:00:00.000Z`)),
  period: run.period,
  gross: moneyNumber(run.grossTotal),
  net: moneyNumber(run.netTotal),
  tax: moneyNumber(run.deductionTotal),
}));

const buildEmployeeHoursTrend = (records = []) => {
  if (!records.length) return [];

  const buckets = Array.from({ length: 4 }, (_, index) => ({
    week: `W${index + 1}`,
    hours: 0,
  }));

  records.forEach((record) => {
    const day = new Date(`${record.date}T00:00:00.000Z`).getUTCDate();
    const bucketIndex = Math.min(3, Math.floor((day - 1) / 7));
    buckets[bucketIndex].hours += Number(record.hours || 0);
  });

  return buckets.map((bucket) => ({
    ...bucket,
    hours: Number(bucket.hours.toFixed(1)),
  }));
};

const buildPayrollSummary = async ({ role, employeeId }) => {
  const currentRun = await prisma.payrollRun.findFirst({
    orderBy: [{ period: "desc" }, { id: "desc" }],
  });

  const currentItems = currentRun
    ? await prisma.payrollItem.findMany({
        where: {
          payrollRunId: currentRun.id,
          ...(isPeopleRole(role) ? {} : { employeeId }),
        },
      })
    : [];

  const totals = currentItems.reduce(
    (acc, item) => ({
      gross: acc.gross + moneyNumber(item.grossPay),
      tax: acc.tax + moneyNumber(item.totalDeduction),
      net: acc.net + moneyNumber(item.netPay),
    }),
    { gross: 0, tax: 0, net: 0 }
  );

  const trendRuns = await prisma.payrollRun.findMany({
    orderBy: [{ period: "asc" }],
    take: 6,
  });

  return {
    currentRun: currentRun
      ? {
          id: currentRun.id,
          period: currentRun.period,
          status: currentRun.status,
          totalEmployees: currentRun.totalEmployees,
          grossTotal: moneyNumber(currentRun.grossTotal),
          deductionTotal: moneyNumber(currentRun.deductionTotal),
          netTotal: moneyNumber(currentRun.netTotal),
        }
      : null,
    totals,
    latestPayslip: currentItems[0]
      ? {
          id: currentItems[0].id,
          employeeId: currentItems[0].employeeId,
          period: currentItems[0].period,
          gross: moneyNumber(currentItems[0].grossPay),
          tax: moneyNumber(currentItems[0].totalDeduction),
          net: moneyNumber(currentItems[0].netPay),
          status: currentItems[0].status,
        }
      : null,
    trend: buildPayrollTrend(trendRuns),
  };
};

const getDashboard = async (employee) => {
  const now = new Date();
  const todayKey = toDateKey(now);
  const monthStart = startOfMonth(now);
  const trendStart = addMonths(monthStart, -5);
  const trendStartKey = toDateKey(trendStart);
  const trendMonths = Array.from({ length: 6 }, (_, index) => addMonths(trendStart, index));
  const todayStart = new Date(`${todayKey}T00:00:00.000Z`);
  const todayEnd = new Date(todayStart.getTime() + MS_PER_DAY - 1);

  const employees = (await prisma.employee.findMany({
    select: publicEmployeeSelect,
    orderBy: { id: "asc" },
  })).map(mapEmployee);

  const currentEmployee = employees.find((item) => item.id === employee.id) || mapEmployee(employee);
  const teamIds = getTeamIds(employees, employee.id);
  const scopedIds = isPeopleRole(employee.role) ? employees.map((item) => item.id) : [employee.id];
  const teamScopedIds = employee.role === "admin" ? employees.map((item) => item.id) : teamIds;
  const scopedEmployees = employees.filter((item) => scopedIds.includes(item.id));
  const teamEmployees = employees.filter((item) => teamScopedIds.includes(item.id));

  const [
    todayAttendance,
    trendAttendance,
    approvedLeavesToday,
    pendingLeaveCount,
    recentLeaves,
    departments,
    employeeAttendance30d,
    employeeLeaves,
    teamTodayAttendance,
    teamApprovedLeavesToday,
    actorLeaveRequests,
    payroll,
    announcements,
    policies,
    onboarding,
    activityFeed,
    performance,
    reports,
  ] = await Promise.all([
    prisma.attendance.findMany({
      where: { date: todayKey, employeeId: { in: scopedIds } },
    }),
    prisma.attendance.findMany({
      where: { date: { gte: trendStartKey }, employeeId: { in: scopedIds } },
      orderBy: { date: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: scopedIds },
        status: "Approved",
        startDate: { lte: todayEnd },
        endDate: { gte: todayStart },
      },
    }),
    prisma.leaveRequest.count({
      where: isPeopleRole(employee.role) ? { status: "Pending" } : { employeeId: employee.id, status: "Pending" },
    }),
    getRecentLeaves(isPeopleRole(employee.role) ? {} : { employeeId: employee.id }),
    prisma.department.findMany({
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            employees: true,
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.attendance.findMany({
      where: {
        employeeId: employee.id,
        date: { gte: toDateKey(new Date(now.getTime() - 30 * MS_PER_DAY)) },
      },
      orderBy: { date: "desc" },
    }),
    getRecentLeaves({ employeeId: employee.id }),
    prisma.attendance.findMany({
      where: { date: todayKey, employeeId: { in: teamScopedIds.length ? teamScopedIds : [-1] } },
      include: {
        employee: {
          select: {
            name: true,
            avatar: true,
            department: true,
          },
        },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        employeeId: { in: teamScopedIds.length ? teamScopedIds : [-1] },
        status: "Approved",
        startDate: { lte: todayEnd },
        endDate: { gte: todayStart },
      },
    }),
    leaveService.getLeaveRequests({ role: employee.role, employeeId: employee.id }),
    employee.role === "admin"
      ? Promise.resolve(null)
      : buildPayrollSummary({ role: employee.role, employeeId: employee.id }),
    announcementService.getRecentAnnouncements({ employee, take: 4 }),
    policyDocumentService.getPolicies(),
    onboardingService.getOnboarding({ actor: employee }),
    activityService.getActivityFeed({ actor: employee, take: 8 }),
    performanceService.getPerformanceSummary(employee),
    reportService.getReportDashboard({ actor: employee }),
  ]);

  const attendanceSummary = buildAttendanceSummary({
    employees: scopedEmployees,
    attendance: todayAttendance,
    approvedLeaves: approvedLeavesToday,
  });

  const employeePresentCount = employeeAttendance30d.filter((record) => record.checkIn).length;
  const employeeLateCount = employeeAttendance30d.filter((record) => record.status === "Late").length;
  const employeeHours = employeeAttendance30d.reduce((sum, record) => sum + (Number(record.hours) || 0), 0);

  const teamSummary = buildAttendanceSummary({
    employees: teamEmployees,
    attendance: teamTodayAttendance,
    approvedLeaves: teamApprovedLeavesToday,
  });
  const actorPendingLeaves = actorLeaveRequests
    .filter((request) => (
      request.status === "Pending"
      && Number(request.pendingApproverId) === Number(employee.id)
      && teamScopedIds.includes(Number(request.employeeId))
    ))
    .slice(0, 5);

  return {
    role: employee.role,
    generatedAt: now.toISOString(),
    summary: {
      totalEmployees: scopedEmployees.length,
      joinedThisMonth: scopedEmployees.filter((item) => {
        const joined = item.joiningDate || item.createdAt;
        return joined && new Date(joined) >= monthStart;
      }).length,
      pendingLeaveRequests: pendingLeaveCount,
      attendance: attendanceSummary,
      attendancePercent: Math.round((attendanceSummary.present / Math.max(1, scopedEmployees.length)) * 100),
    },
    attendanceTrend: buildAttendanceTrend({ attendance: trendAttendance, months: trendMonths }),
    headcountByDepartment: departments.map((department) => ({
      id: department.id,
      name: department.name,
      value: department._count.employees,
    })),
    recentLeaveRequests: recentLeaves,
    employee: {
      id: currentEmployee.id,
      name: currentEmployee.name,
      designation: currentEmployee.designation,
      department: currentEmployee.department,
      attendance30d: {
        records: employeeAttendance30d.length,
        present: employeePresentCount,
        late: employeeLateCount,
        hours: Number(employeeHours.toFixed(1)),
        hoursTrend: buildEmployeeHoursTrend(employeeAttendance30d),
      },
      leave: {
        pending: employeeLeaves.filter((request) => request.status === "Pending").length,
        approved: employeeLeaves.filter((request) => request.status === "Approved").length,
        rejected: employeeLeaves.filter((request) => request.status === "Rejected").length,
        recent: employeeLeaves,
      },
      payroll: payroll?.latestPayslip || null,
    },
    payroll,
    announcements,
    policies: {
      total: policies.length,
      mandatory: policies.filter((policy) => policy.mandatory).length,
      recent: policies.slice(0, 4),
    },
    upcomingBirthdays: [],
    onboarding: {
      summary: onboarding.summary,
      me: onboarding.me,
      employees: onboarding.employees.slice(0, 5),
    },
    activityFeed,
    performance,
    reports,
    team: {
      managerId: employee.id,
      directReports: employees.filter((item) => item.reportingManagerId === employee.id).length,
      teamSize: teamEmployees.length,
      attendance: teamSummary,
      attendanceRecords: teamTodayAttendance.map(mapAttendanceRecord),
      pendingLeaveRequests: actorPendingLeaves.length,
      recentLeaveRequests: actorPendingLeaves,
      reports: teamEmployees.map((item) => ({
        id: item.id,
        name: item.name,
        email: item.email,
        designation: item.designation,
        department: item.department,
        status: item.status,
      })),
    },
  };
};

module.exports = {
  getDashboard,
};
