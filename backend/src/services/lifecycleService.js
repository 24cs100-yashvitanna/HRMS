const prisma = require("../database/prisma");
const fs = require("fs");
const path = require("path");
const { storageRoot: documentStorageRoot } = require("../middleware/documentUpload");

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const VALID_TYPES = new Set(["onboarding", "offboarding"]);
const PEOPLE_ROLES = new Set(["admin", "hr"]);
const CHECKLIST_STATUSES = new Set(["Not Started", "In Progress", "Completed"]);
const DEFAULT_CHECKLIST_NAMES = {
  onboarding: "Default Onboarding Checklist",
  offboarding: "Default Offboarding Checklist",
};
const DEFAULT_CHECKLIST_ITEMS = {
  onboarding: [
    { title: "Complete employee profile", required: true, requiresDocument: false, sortOrder: 10 },
    { title: "Upload identity document", required: true, requiresDocument: true, sortOrder: 20 },
    { title: "Review company policies", required: true, requiresDocument: false, sortOrder: 30 },
    { title: "Confirm bank and payroll details", required: true, requiresDocument: false, sortOrder: 40 },
  ],
  offboarding: [
    { title: "Confirm final working day", required: true, requiresDocument: false, sortOrder: 10 },
    { title: "Return company assets", required: true, requiresDocument: false, sortOrder: 20 },
    { title: "Upload exit clearance document", required: false, requiresDocument: true, sortOrder: 30 },
    { title: "Complete exit feedback", required: false, requiresDocument: false, sortOrder: 40 },
  ],
};

const isPeopleRole = (role) => PEOPLE_ROLES.has(String(role || "").toLowerCase());
const normalizeType = (type = "onboarding") => String(type || "onboarding").toLowerCase();

const assertType = (type) => {
  const normalized = normalizeType(type);
  if (!VALID_TYPES.has(normalized)) {
    const error = new Error("Lifecycle type must be onboarding or offboarding");
    error.statusCode = 400;
    throw error;
  }
  return normalized;
};

const employeeSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  designation: true,
  avatar: true,
  joiningDate: true,
  status: true,
  reportingManagerId: true,
  createdAt: true,
};

const processInclude = {
  employee: { select: employeeSelect },
  template: true,
  tasks: {
    include: {
      taskTemplate: true,
    },
    orderBy: [{ taskTemplate: { sortOrder: "asc" } }, { id: "asc" }],
  },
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
    select: { id: true, reportingManagerId: true },
  });
  return [actor.id, ...getTeamIds(employees, actor.id)];
};

const statusFor = ({ completed, total }) => {
  if (!total || completed === 0) return "Not Started";
  if (completed >= total) return "Completed";
  return "In Progress";
};

const mapTemplateTask = (task) => ({
  id: task.id,
  title: task.title,
  description: task.description || "",
  required: task.required,
  requiresDocument: task.requiresDocument,
  dueDays: task.dueDays,
  sortOrder: task.sortOrder,
  isActive: task.isActive,
});

const mapTemplate = (template) => ({
  id: template.id,
  name: template.name,
  type: template.type,
  description: template.description || "",
  isDefault: template.isDefault,
  isActive: template.isActive,
  tasks: template.tasks?.map(mapTemplateTask) || [],
});

const mapTask = (task) => ({
  id: task.id,
  itemId: task.id,
  taskTemplateId: task.taskTemplateId,
  title: task.title,
  label: task.title,
  description: task.description || "",
  required: task.required,
  requiresDocument: task.requiresDocument,
  dueDate: task.dueDate?.toISOString?.() || null,
  status: task.status,
  completed: task.status === "Completed",
  completedAt: task.completedAt?.toISOString?.() || null,
  documentName: task.documentName || "",
  documentUrl: task.documentUrl || "",
  note: task.note || "",
});

const mapProcess = (process) => {
  const tasks = process.tasks || [];
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === "Completed").length;
  const requiredTasks = tasks.filter((task) => task.required);
  const requiredCompleted = requiredTasks.filter((task) => task.status === "Completed").length;
  const requiredDocumentTasks = tasks.filter((task) => task.required && task.requiresDocument);
  const docsVerified = requiredDocumentTasks.length ? requiredDocumentTasks.every((task) => task.documentName) : true;
  const derivedStatus = statusFor({ completed: requiredCompleted, total: requiredTasks.length || total });

  return {
    id: process.id,
    processId: process.id,
    type: process.type,
    status: derivedStatus,
    rawStatus: process.status,
    employeeId: process.employeeId,
    name: process.employee?.name || "Employee",
    email: process.employee?.email || "",
    title: process.employee?.designation || "Employee",
    department: process.employee?.department || "",
    avatar: process.employee?.avatar,
    startDate: process.startDate,
    targetDate: process.targetDate,
    reportingManagerId: process.employee?.reportingManagerId,
    templateId: process.templateId,
    templateName: process.template?.name || "",
    completed,
    total,
    requiredCompleted,
    requiredTotal: requiredTasks.length,
    percent: total ? Math.round((completed / total) * 100) : 0,
    docsVerified,
    tasks: tasks.map(mapTask),
  };
};

const buildSummary = (processes) => ({
  total: processes.length,
  inProgress: processes.filter((item) => item.status === "In Progress").length,
  completed: processes.filter((item) => item.status === "Completed").length,
  docsPending: processes.filter((item) => !item.docsVerified).length,
  overdue: processes.filter((item) => item.tasks.some((task) => task.dueDate && new Date(task.dueDate) < new Date() && !task.completed)).length,
});

const getDefaultTemplate = async (type) => {
  let template = await prisma.lifecycleTemplate.findFirst({
    where: { type, isActive: true, isDefault: true },
    include: {
      tasks: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });
  if (!template) {
    template = await prisma.lifecycleTemplate.create({
      data: {
        name: DEFAULT_CHECKLIST_NAMES[type],
        type,
        isDefault: true,
        tasks: {
          create: DEFAULT_CHECKLIST_ITEMS[type].map((task) => ({
            ...task,
            assigneeType: "Employee",
            requiresApproval: false,
          })),
        },
      },
      include: {
        tasks: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        },
      },
    });
  }
  if (!template) {
    const error = new Error(`No active ${type} template exists`);
    error.statusCode = 400;
    throw error;
  }
  return template;
};

const getDefaultChecklist = async ({ actor, type }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage lifecycle checklists");
    error.statusCode = 403;
    throw error;
  }

  const checklistType = assertType(type);
  const checklist = await getDefaultTemplate(checklistType);
  if (!checklist.isDefault || checklist.name !== DEFAULT_CHECKLIST_NAMES[checklistType]) {
    await prisma.lifecycleTemplate.updateMany({
      where: { type: checklistType, isDefault: true, id: { not: checklist.id } },
      data: { isDefault: false },
    });
    await prisma.lifecycleTemplate.update({
      where: { id: checklist.id },
      data: {
        name: DEFAULT_CHECKLIST_NAMES[checklistType],
        isDefault: true,
      },
    });
    checklist.name = DEFAULT_CHECKLIST_NAMES[checklistType];
    checklist.isDefault = true;
  }
  return mapTemplate(checklist);
};

const addDefaultChecklistItem = async ({ actor, type, input }) => {
  const checklist = await getDefaultChecklist({ actor, type });
  const title = String(input.title || "").trim();
  if (!title) {
    const error = new Error("Checklist item title is required");
    error.statusCode = 400;
    throw error;
  }

  const sortOrder = input.sortOrder === undefined ? 0 : Number(input.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    const error = new Error("Checklist item order must be a whole number greater than or equal to zero");
    error.statusCode = 400;
    throw error;
  }

  const task = await prisma.lifecycleTaskTemplate.create({
    data: {
      templateId: checklist.id,
      title,
      description: input.description ? String(input.description).trim() : null,
      assigneeType: "Employee",
      assigneeRole: null,
      assigneeDepartment: null,
      required: input.required !== undefined ? Boolean(input.required) : true,
      requiresDocument: Boolean(input.requiresDocument),
      requiresApproval: false,
      dueDays: null,
      sortOrder,
    },
  });
  return mapTemplateTask(task);
};

const updateDefaultChecklistItem = async ({ actor, type, itemId, input }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage lifecycle checklists");
    error.statusCode = 403;
    throw error;
  }

  assertType(type);
  const task = await prisma.lifecycleTaskTemplate.findUnique({
    where: { id: itemId },
    include: { template: true },
  });
  if (!task || task.template.type !== normalizeType(type) || !task.template.isActive) {
    const error = new Error("Checklist item not found");
    error.statusCode = 404;
    throw error;
  }

  const data = {
    assigneeType: "Employee",
    assigneeRole: null,
    assigneeDepartment: null,
    requiresApproval: false,
    dueDays: null,
  };
  if (input.title !== undefined) {
    data.title = String(input.title || "").trim();
    if (!data.title) {
      const error = new Error("Checklist item title is required");
      error.statusCode = 400;
      throw error;
    }
  }
  if (input.description !== undefined) data.description = input.description ? String(input.description).trim() : null;
  if (input.required !== undefined) data.required = Boolean(input.required);
  if (input.requiresDocument !== undefined) data.requiresDocument = Boolean(input.requiresDocument);
  if (input.sortOrder !== undefined) {
    data.sortOrder = Number(input.sortOrder);
    if (!Number.isInteger(data.sortOrder) || data.sortOrder < 0) {
      const error = new Error("Checklist item order must be a whole number greater than or equal to zero");
      error.statusCode = 400;
      throw error;
    }
  }

  const updated = await prisma.lifecycleTaskTemplate.update({
    where: { id: itemId },
    data,
  });
  return mapTemplateTask(updated);
};

const deleteDefaultChecklistItem = async ({ actor, type, itemId }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage lifecycle checklists");
    error.statusCode = 403;
    throw error;
  }

  assertType(type);
  const task = await prisma.lifecycleTaskTemplate.findUnique({
    where: { id: itemId },
    include: { template: true },
  });
  if (!task || task.template.type !== normalizeType(type) || !task.template.isActive) {
    const error = new Error("Checklist item not found");
    error.statusCode = 404;
    throw error;
  }

  await prisma.lifecycleTaskTemplate.update({
    where: { id: itemId },
    data: { isActive: false },
  });
  return { id: itemId };
};

const assignProcess = async ({ actor, employeeId, type, templateId, startDate, targetDate }) => {
  const processType = assertType(type);
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can assign lifecycle workflows");
    error.statusCode = 403;
    throw error;
  }

  const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true } });
  if (!employee) {
    const error = new Error("Employee not found");
    error.statusCode = 404;
    throw error;
  }

  const existing = await prisma.lifecycleProcess.findFirst({
    where: { employeeId, type: processType, status: { not: "Cancelled" } },
    include: processInclude,
    orderBy: [{ createdAt: "desc" }],
  });
  if (existing) {
    const error = new Error(`Active ${processType} workflow already exists for this employee`);
    error.statusCode = 409;
    throw error;
  }

  const normalizedTemplateId = templateId === undefined || templateId === null || templateId === "" ? undefined : Number(templateId);
  if (normalizedTemplateId !== undefined) {
    const error = new Error("Custom lifecycle templates are no longer supported. Start the default checklist instead.");
    error.statusCode = 400;
    throw error;
  }

  const template = await getDefaultTemplate(processType);

  if (!template || template.type !== processType || !template.isActive) {
    const error = new Error("Lifecycle template not found for this type");
    error.statusCode = 400;
    throw error;
  }

  const startedAt = startDate ? new Date(startDate) : new Date();
  if (Number.isNaN(startedAt.getTime())) {
    const error = new Error("Valid lifecycle start date is required");
    error.statusCode = 400;
    throw error;
  }
  const targetAt = targetDate ? new Date(targetDate) : null;
  if (targetAt && Number.isNaN(targetAt.getTime())) {
    const error = new Error("Valid lifecycle target date is required");
    error.statusCode = 400;
    throw error;
  }
  if (targetAt && targetAt < startedAt) {
    const error = new Error("Lifecycle target date cannot be before the start date");
    error.statusCode = 400;
    throw error;
  }

  const process = await prisma.lifecycleProcess.create({
    data: {
      employeeId,
      templateId: template.id,
      type: processType,
      status: "Not Started",
      startDate: startedAt,
      targetDate: targetAt,
      createdById: actor.id,
      tasks: {
        create: template.tasks.map((task) => ({
          taskTemplateId: task.id,
          title: task.title,
          description: task.description,
          assigneeType: "Employee",
          assigneeRole: null,
          assigneeDepartment: null,
          required: task.required,
          requiresDocument: task.requiresDocument,
          requiresApproval: false,
          status: "Not Started",
          dueDate: task.dueDays === null || task.dueDays === undefined ? null : new Date(startedAt.getTime() + Number(task.dueDays) * MS_PER_DAY),
        })),
      },
    },
    include: processInclude,
  });
  return process;
};

const getLifecycle = async ({ actor, type = "onboarding" }) => {
  const lifecycleType = assertType(type);
  const visibleIds = await getVisibleEmployeeIds(actor);

  const processes = await prisma.lifecycleProcess.findMany({
    where: {
      type: lifecycleType,
      employeeId: { in: visibleIds.length ? visibleIds : [-1] },
      status: { not: "Cancelled" },
    },
    include: processInclude,
    orderBy: [{ startDate: "desc" }, { id: "desc" }],
  });

  const mapped = processes.map(mapProcess);
  const manageable = isPeopleRole(actor.role) ? mapped : mapped.filter((item) => item.employeeId !== actor.id);
  const summarySource = isPeopleRole(actor.role) ? mapped : manageable;

  return {
    type: lifecycleType,
    summary: buildSummary(summarySource),
    processes: manageable,
    employees: manageable,
    me: mapped.find((item) => item.employeeId === actor.id) || null,
  };
};

const canUpdateTask = ({ actor, process, task }) => {
  if (isPeopleRole(actor.role)) return true;
  if (process.employeeId === actor.id) return true;
  return false;
};

const updateTask = async ({ actor, taskId, completed, status, documentName, documentUrl, note }) => {
  const task = await prisma.lifecycleTask.findUnique({
    where: { id: taskId },
    include: {
      process: { include: { employee: { select: employeeSelect } } },
      taskTemplate: true,
    },
  });

  if (!task) {
    const error = new Error("Lifecycle task not found");
    error.statusCode = 404;
    throw error;
  }

  const visibleIds = await getVisibleEmployeeIds(actor);
  if (!visibleIds.includes(task.process.employeeId) || !canUpdateTask({ actor, process: task.process, task })) {
    const error = new Error("You do not have permission to update this lifecycle task");
    error.statusCode = 403;
    throw error;
  }

  const data = {};
  const nextDocumentName = documentName !== undefined ? (documentName ? String(documentName).trim() : null) : task.documentName;
  if (documentName !== undefined) data.documentName = nextDocumentName;
  if (documentUrl !== undefined) data.documentUrl = documentUrl ? String(documentUrl).trim() : null;
  if (note !== undefined) data.note = String(note || "").trim();
  if (status !== undefined) {
    if (!isPeopleRole(actor.role)) {
      const error = new Error("Employees can only mark checklist items complete or incomplete");
      error.statusCode = 403;
      throw error;
    }
    data.status = String(status);
    if (!CHECKLIST_STATUSES.has(data.status)) {
      const error = new Error("Checklist status must be Not Started, In Progress, or Completed");
      error.statusCode = 400;
      throw error;
    }
    data.completedAt = data.status === "Completed" ? new Date() : null;
  } else if (completed !== undefined) {
    data.status = completed ? "Completed" : "Not Started";
    data.completedAt = completed ? new Date() : null;
    data.approvedAt = null;
    data.approvedById = null;
  }

  const updated = await prisma.lifecycleTask.update({
    where: { id: taskId },
    data,
    include: {
      taskTemplate: true,
    },
  });

  await refreshProcessStatus(task.processId);
  return mapTask(updated);
};

const uploadTaskDocument = async ({ actor, taskId, file }) => {
  if (!file) {
    const error = new Error("Document file is required");
    error.statusCode = 400;
    throw error;
  }

  return updateTask({
    actor,
    taskId,
    completed: true,
    documentName: file.originalname,
    documentUrl: file.filename,
  });
};

const getTaskDocumentFile = async ({ actor, taskId }) => {
  const task = await prisma.lifecycleTask.findUnique({
    where: { id: taskId },
    include: { process: true },
  });

  if (!task || !task.documentUrl) {
    const error = new Error("Lifecycle task document not found");
    error.statusCode = 404;
    throw error;
  }

  const visibleIds = await getVisibleEmployeeIds(actor);
  if (!visibleIds.includes(task.process.employeeId)) {
    const error = new Error("You do not have permission to download this lifecycle document");
    error.statusCode = 403;
    throw error;
  }

  const absolutePath = path.resolve(documentStorageRoot, task.documentUrl);
  if (!absolutePath.startsWith(documentStorageRoot) || !fs.existsSync(absolutePath)) {
    const error = new Error("Lifecycle task document file is not available");
    error.statusCode = 404;
    throw error;
  }

  return { task, absolutePath };
};

const refreshProcessStatus = async (processId) => {
  const process = await prisma.lifecycleProcess.findUnique({
    where: { id: processId },
    include: { tasks: true },
  });
  if (!process) return null;

  const required = process.tasks.filter((task) => task.required);
  const completionScope = required.length ? required : process.tasks;
  const requiredDone = completionScope.length ? completionScope.every((task) => task.status === "Completed") : false;
  const anyStarted = process.tasks.some((task) => task.status === "In Progress" || task.status === "Completed");
  const status = requiredDone ? "Completed" : anyStarted ? "In Progress" : "Not Started";
  return prisma.lifecycleProcess.update({
    where: { id: processId },
    data: {
      status,
      completedAt: status === "Completed" ? new Date() : null,
    },
  });
};

module.exports = {
  assignProcess,
  addDefaultChecklistItem,
  deleteDefaultChecklistItem,
  getDefaultChecklist,
  getLifecycle,
  getTaskDocumentFile,
  uploadTaskDocument,
  updateTask,
  updateDefaultChecklistItem,
};
