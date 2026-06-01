const prisma = require("../database/prisma");

const isPeopleRole = (role) => role === "admin" || role === "hr";

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  department: true,
  designation: true,
  avatar: true,
  joiningDate: true,
  status: true,
  reportingManagerId: true,
  createdAt: true,
};

const getTeamIds = (employees, managerId) => {
  const directReports = employees.filter((employee) => employee.reportingManagerId === managerId);
  const nested = directReports.flatMap((employee) => getTeamIds(employees, employee.id));
  return [...directReports.map((employee) => employee.id), ...nested];
};

const getVisibleEmployeeIds = async (actor) => {
  if (isPeopleRole(actor.role)) {
    const employees = await prisma.employee.findMany({ select: { id: true } });
    return employees.map((employee) => employee.id);
  }

  const employees = await prisma.employee.findMany({
    select: {
      id: true,
      reportingManagerId: true,
    },
  });
  return [actor.id, ...getTeamIds(employees, actor.id)];
};

const getActiveTasks = () => prisma.onboardingTask.findMany({
  where: { isActive: true },
  orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
});

const ensureEmployeeTasks = async (employeeIds) => {
  const ids = [...new Set(employeeIds.filter(Boolean))];
  if (!ids.length) return;

  const tasks = await getActiveTasks();
  for (const employeeId of ids) {
    for (const task of tasks) {
      await prisma.employeeOnboardingTask.upsert({
        where: {
          employeeId_taskId: {
            employeeId,
            taskId: task.id,
          },
        },
        update: {},
        create: {
          employeeId,
          taskId: task.id,
        },
      });
    }
  }
};

const mapTask = (item) => ({
  id: item.task?.code || String(item.taskId),
  itemId: item.id,
  taskId: item.taskId,
  code: item.task?.code,
  label: item.task?.label,
  owner: item.task?.owner,
  required: Boolean(item.task?.required),
  status: item.status,
  completed: item.status === "Completed",
  completedAt: item.completedAt?.toISOString?.() || null,
  verifiedAt: item.verifiedAt?.toISOString?.() || null,
  note: item.note || "",
});

const statusFor = ({ completed, total }) => {
  if (total === 0 || completed === 0) return "Not Started";
  if (completed >= total) return "Completed";
  if (completed / total >= 0.8) return "Almost Done";
  return "In Progress";
};

const mapEmployeeProgress = (employee, items = []) => {
  const total = items.length;
  const completed = items.filter((item) => item.status === "Completed").length;
  const employeeOwnedRequired = items.filter((item) => item.task?.owner === "Employee" && item.task?.required);
  const docsVerified = employeeOwnedRequired.length > 0 && employeeOwnedRequired.every((item) => item.status === "Completed");

  return {
    employeeId: employee.id,
    name: employee.name,
    email: employee.email,
    title: employee.designation || "Employee",
    department: employee.department,
    avatar: employee.avatar,
    startDate: employee.joiningDate || employee.createdAt,
    reportingManagerId: employee.reportingManagerId,
    completed,
    total,
    percent: total ? Math.round((completed / total) * 100) : 0,
    docsVerified,
    status: statusFor({ completed, total }),
    tasks: items.map(mapTask),
  };
};

const getOnboarding = async ({ actor }) => {
  const visibleIds = await getVisibleEmployeeIds(actor);
  await ensureEmployeeTasks(visibleIds);

  const [employees, items] = await Promise.all([
    prisma.employee.findMany({
      where: { id: { in: visibleIds.length ? visibleIds : [-1] } },
      select: employeeSelect,
      orderBy: [{ joiningDate: "desc" }, { createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.employeeOnboardingTask.findMany({
      where: { employeeId: { in: visibleIds.length ? visibleIds : [-1] } },
      include: { task: true },
      orderBy: [{ employeeId: "asc" }, { task: { sortOrder: "asc" } }],
    }),
  ]);

  const itemsByEmployee = new Map();
  items.forEach((item) => {
    const bucket = itemsByEmployee.get(item.employeeId) || [];
    bucket.push(item);
    itemsByEmployee.set(item.employeeId, bucket);
  });

  const progress = employees.map((employee) => mapEmployeeProgress(employee, itemsByEmployee.get(employee.id) || []));
  const manageableProgress = isPeopleRole(actor.role)
    ? progress
    : progress.filter((item) => item.employeeId !== actor.id);
  const summarySource = isPeopleRole(actor.role) ? progress : manageableProgress;
  const summary = {
    total: summarySource.length,
    inProgress: summarySource.filter((item) => item.status === "In Progress" || item.status === "Almost Done").length,
    completed: summarySource.filter((item) => item.status === "Completed").length,
    docsPending: summarySource.filter((item) => !item.docsVerified).length,
  };

  return {
    summary,
    employees: manageableProgress,
    me: progress.find((item) => item.employeeId === actor.id) || null,
  };
};

const updateTask = async ({ actor, itemId, completed, note }) => {
  const item = await prisma.employeeOnboardingTask.findUnique({
    where: { id: itemId },
    include: {
      task: true,
      employee: { select: employeeSelect },
    },
  });

  if (!item) {
    const error = new Error("Onboarding task not found");
    error.statusCode = 404;
    throw error;
  }

  const visibleIds = await getVisibleEmployeeIds(actor);
  if (!visibleIds.includes(item.employeeId)) {
    const error = new Error("You do not have permission to update this onboarding task");
    error.statusCode = 403;
    throw error;
  }

  const isSelf = item.employeeId === actor.id;
  if (!isSelf && !isPeopleRole(actor.role) && item.task.owner !== "Manager") {
    const error = new Error("Managers can only update manager-owned onboarding tasks");
    error.statusCode = 403;
    throw error;
  }

  if (isSelf && item.task.owner !== "Employee") {
    const error = new Error("Only employee-owned onboarding tasks can be updated by the employee");
    error.statusCode = 403;
    throw error;
  }

  const updated = await prisma.employeeOnboardingTask.update({
    where: { id: itemId },
    data: {
      status: completed ? "Completed" : "Pending",
      completedAt: completed ? new Date() : null,
      note: note === undefined ? item.note : String(note || "").trim(),
    },
    include: { task: true },
  });

  return mapTask(updated);
};

module.exports = {
  getOnboarding,
  updateTask,
};
