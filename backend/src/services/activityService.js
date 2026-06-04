const prisma = require("../database/prisma");
const announcementService = require("./announcementService");
const policyService = require("./policyService");

const DEFAULT_TAKE = 12;
const PEOPLE_ROLES = new Set(["admin", "hr"]);
const FINAL_LEAVE_STATUSES = new Set(["Approved", "Rejected"]);
const COMPLETED_TASK_STATUSES = new Set(["Completed", "Approved", "In Review"]);

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());

const toIso = (date) => date?.toISOString?.() || new Date(0).toISOString();

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const getVisibilityScope = async (actor) => {
  if (isPeopleRole(actor.role)) {
    const employees = await prisma.employee.findMany({
      select: { id: true, reportingManagerId: true },
    });
    return {
      companyWide: true,
      visibleEmployeeIds: employees.map((employee) => employee.id),
      teamEmployeeIds: employees.map((employee) => employee.id),
      payrollEmployeeIds: employees.map((employee) => employee.id),
    };
  }

  const employees = await prisma.employee.findMany({
    select: { id: true, reportingManagerId: true },
  });
  const teamEmployeeIds = getTeamIds(employees, actor.id);

  return {
    companyWide: false,
    visibleEmployeeIds: [actor.id, ...teamEmployeeIds],
    teamEmployeeIds,
    payrollEmployeeIds: [actor.id],
  };
};

const activity = ({
  id,
  module,
  type,
  title,
  description,
  occurredAt,
  employee,
  actorName,
  visibility = "company",
  href,
  metadata = {},
}) => ({
  id: `${module}:${type}:${id}`,
  module,
  type,
  title,
  description,
  occurredAt: toIso(occurredAt),
  employeeId: employee?.id || null,
  employeeName: employee?.name || null,
  employeeAvatar: employee?.avatar || null,
  actorName: actorName || null,
  visibility,
  href,
  metadata,
});

const lifecycleTitle = (task) => {
  const type = task.process.type === "offboarding" ? "Offboarding" : "Onboarding";
  if (task.status === "In Review") return `${type} task submitted for review`;
  if (task.status === "Approved") return `${type} task approved`;
  return `${type} task completed`;
};

const getLifecycleActivities = async ({ visibleEmployeeIds, take }) => {
  if (!visibleEmployeeIds.length) return [];

  const [processes, tasks] = await Promise.all([
    prisma.lifecycleProcess.findMany({
      where: {
        employeeId: { in: visibleEmployeeIds },
        status: { not: "Cancelled" },
      },
      include: {
        employee: { select: { id: true, name: true, avatar: true, designation: true } },
        template: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
    }),
    prisma.lifecycleTask.findMany({
      where: {
        process: {
          employeeId: { in: visibleEmployeeIds },
          status: { not: "Cancelled" },
        },
        status: { in: Array.from(COMPLETED_TASK_STATUSES) },
      },
      include: {
        approvedBy: { select: { name: true } },
        process: {
          select: {
            type: true,
            employee: { select: { id: true, name: true, avatar: true, designation: true } },
          },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take,
    }),
  ]);

  return [
    ...processes.map((process) => activity({
      id: process.id,
      module: "lifecycle",
      type: `${process.type}_assigned`,
      title: `${process.type === "offboarding" ? "Offboarding" : "Onboarding"} workflow assigned`,
      description: `${process.employee.name} was assigned ${process.template?.name || "a lifecycle workflow"}.`,
      occurredAt: process.createdAt,
      employee: process.employee,
      visibility: "employee",
      href: process.type === "offboarding" ? "/offboarding" : "/onboarding",
      metadata: { status: process.status, lifecycleType: process.type },
    })),
    ...tasks.map((task) => activity({
      id: task.id,
      module: "lifecycle",
      type: `${task.process.type}_task_${String(task.status).toLowerCase().replace(/\s+/g, "_")}`,
      title: lifecycleTitle(task),
      description: `${task.process.employee.name}: ${task.title}`,
      occurredAt: task.approvedAt || task.completedAt || task.updatedAt,
      employee: task.process.employee,
      actorName: task.approvedBy?.name || null,
      visibility: "employee",
      href: task.process.type === "offboarding" ? "/offboarding" : "/onboarding",
      metadata: {
        status: task.status,
        lifecycleType: task.process.type,
        requiresDocument: task.requiresDocument,
        documentName: task.documentName || null,
      },
    })),
  ];
};

const getLeaveActivities = async ({ visibleEmployeeIds, take }) => {
  if (!visibleEmployeeIds.length) return [];

  const leaves = await prisma.leaveRequest.findMany({
    where: {
      employeeId: { in: visibleEmployeeIds },
      status: { in: Array.from(FINAL_LEAVE_STATUSES) },
    },
    include: {
      employee: { select: { id: true, name: true, avatar: true, department: true } },
      approver: { select: { name: true } },
    },
    orderBy: [{ decidedAt: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
    take,
  });

  return leaves.map((request) => activity({
    id: request.id,
    module: "leave",
    type: `leave_${request.status.toLowerCase()}`,
    title: `Leave ${request.status.toLowerCase()}`,
    description: `${request.employee?.name || "Employee"}'s ${request.type} leave was ${request.status.toLowerCase()}.`,
    occurredAt: request.decidedAt || request.updatedAt,
    employee: request.employee,
    actorName: request.approver?.name || null,
    visibility: "employee",
    href: "/leave",
    metadata: { status: request.status, leaveType: request.type, days: request.days },
  }));
};

const getEmployeeActivities = async ({ actor, companyWide, visibleEmployeeIds, take }) => {
  if (!visibleEmployeeIds.length) return [];

  const employees = await prisma.employee.findMany({
    where: { id: { in: visibleEmployeeIds } },
    select: {
      id: true,
      name: true,
      avatar: true,
      designation: true,
      department: true,
      createdAt: true,
      joiningDate: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });

  return employees.map((employee) => activity({
    id: employee.id,
    module: "employees",
    type: "employee_joined",
    title: "New employee joined",
    description: `${employee.name} joined ${employee.department || "the company"}${employee.designation ? ` as ${employee.designation}` : ""}.`,
    occurredAt: employee.joiningDate || employee.createdAt,
    employee,
    visibility: "employee",
    href: companyWide ? "/employees" : employee.id === actor.id ? "/my-profile" : "/team",
  }));
};

const getPayrollActivities = async ({ companyWide, payrollEmployeeIds, take }) => {
  if (companyWide) {
    const runs = await prisma.payrollRun.findMany({
      include: { generatedBy: { select: { name: true } } },
      orderBy: [{ generatedAt: "desc" }, { id: "desc" }],
      take,
    });

    return runs.map((run) => activity({
      id: run.id,
      module: "payroll",
      type: run.status === "Paid" ? "payroll_paid" : "payroll_generated",
      title: run.status === "Paid" ? "Payroll marked paid" : "Payroll generated",
      description: `${run.period} payroll covers ${run.totalEmployees} employees.`,
      occurredAt: run.paidAt || run.generatedAt,
      actorName: run.generatedBy?.name || null,
      visibility: "company",
      href: "/payroll",
      metadata: {
        period: run.period,
        status: run.status,
        totalEmployees: run.totalEmployees,
        netTotal: Number(run.netTotal || 0),
      },
    }));
  }

  const items = await prisma.payrollItem.findMany({
    where: { employeeId: { in: payrollEmployeeIds } },
    include: {
      employee: { select: { id: true, name: true, avatar: true } },
      payrollRun: { select: { status: true, generatedAt: true, paidAt: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
  });

  return items.map((item) => activity({
    id: item.id,
    module: "payroll",
    type: item.status === "Paid" ? "payslip_paid" : "payslip_generated",
    title: item.status === "Paid" ? "Payslip paid" : "Payslip generated",
    description: `${item.period} payslip is ${String(item.status).toLowerCase()}.`,
    occurredAt: item.paidAt || item.payrollRun?.paidAt || item.createdAt,
    employee: item.employee,
    visibility: "private",
    href: "/payroll",
    metadata: { period: item.period, status: item.status, netPay: Number(item.netPay || 0) },
  }));
};

const getAnnouncementActivities = async ({ actor, take }) => {
  const announcements = await announcementService.getRecentAnnouncements({ employee: actor, take });

  return announcements.map((announcement) => activity({
    id: announcement.id,
    module: "announcements",
    type: "announcement_published",
    title: "Announcement published",
    description: announcement.title,
    occurredAt: new Date(announcement.postedAt),
    actorName: announcement.author,
    visibility: announcement.visibility || "company",
    href: "/announcements",
    metadata: { priority: announcement.priority, category: announcement.category },
  }));
};

const getPolicyActivities = async ({ take }) => {
  const policies = await policyService.getPolicies();

  return policies.slice(0, take).map((policy) => activity({
    id: policy.id,
    module: "policies",
    type: "policy_updated",
    title: policy.hasFile ? "Policy document updated" : "Policy updated",
    description: `${policy.title} ${policy.version || ""}`.trim(),
    occurredAt: new Date(policy.updatedAt),
    actorName: policy.updatedBy,
    visibility: "company",
    href: "/policies",
    metadata: {
      category: policy.category,
      mandatory: policy.mandatory,
      hasFile: policy.hasFile,
    },
  }));
};

const getActivityFeed = async ({ actor, take = DEFAULT_TAKE } = {}) => {
  const limit = Math.max(1, Math.min(Number(take) || DEFAULT_TAKE, 50));
  const scope = await getVisibilityScope(actor);

  const buckets = await Promise.all([
    getAnnouncementActivities({ actor, take: limit }),
    getLifecycleActivities({ visibleEmployeeIds: scope.visibleEmployeeIds, take: limit }),
    getEmployeeActivities({ actor, companyWide: scope.companyWide, visibleEmployeeIds: scope.visibleEmployeeIds, take: limit }),
    getLeaveActivities({ visibleEmployeeIds: scope.visibleEmployeeIds, take: limit }),
    getPayrollActivities({ companyWide: scope.companyWide, payrollEmployeeIds: scope.payrollEmployeeIds, take: limit }),
    getPolicyActivities({ take: limit }),
  ]);

  return buckets
    .flat()
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    .slice(0, limit);
};

module.exports = {
  getActivityFeed,
};
