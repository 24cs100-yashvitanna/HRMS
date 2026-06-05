const prisma = require("../database/prisma");
const fs = require("fs");
const path = require("path");
const { storageRoot: documentStorageRoot } = require("../middleware/documentUpload");

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const VALID_TYPES = new Set(["onboarding", "offboarding"]);
const PEOPLE_ROLES = new Set(["admin", "hr"]);
const VALID_ASSIGNEE_TYPES = new Set(["Employee", "Manager", "Role", "Department", "HR", "Admin", "IT", "Finance"]);
const VALID_TASK_STATUSES = new Set(["Pending", "In Progress", "In Review", "Completed", "Approved"]);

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
      approvedBy: { select: { id: true, name: true } },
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
  if (completed / total >= 0.8) return "Almost Done";
  return "In Progress";
};

const mapTemplateTask = (task) => ({
  id: task.id,
  title: task.title,
  description: task.description || "",
  assigneeType: task.assigneeType,
  assigneeRole: task.assigneeRole,
  assigneeDepartment: task.assigneeDepartment,
  owner: task.assigneeType,
  required: task.required,
  requiresDocument: task.requiresDocument,
  requiresApproval: task.requiresApproval,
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
  assigneeType: task.assigneeType,
  assigneeRole: task.assigneeRole,
  assigneeDepartment: task.assigneeDepartment,
  owner: task.assigneeType,
  required: task.required,
  requiresDocument: task.requiresDocument,
  requiresApproval: task.requiresApproval,
  dueDate: task.dueDate?.toISOString?.() || null,
  status: task.status,
  completed: ["Completed", "Approved"].includes(task.status),
  completedAt: task.completedAt?.toISOString?.() || null,
  approvedAt: task.approvedAt?.toISOString?.() || null,
  approvedByName: task.approvedBy?.name || null,
  documentName: task.documentName || "",
  documentUrl: task.documentUrl || "",
  note: task.note || "",
});

const mapProcess = (process) => {
  const tasks = process.tasks || [];
  const total = tasks.length;
  const completed = tasks.filter((task) => ["Completed", "Approved"].includes(task.status)).length;
  const requiredTasks = tasks.filter((task) => task.required);
  const requiredCompleted = requiredTasks.filter((task) => ["Completed", "Approved"].includes(task.status)).length;
  const documentTasks = tasks.filter((task) => task.requiresDocument);
  const docsVerified = documentTasks.length ? documentTasks.every((task) => task.documentName && ["Completed", "Approved"].includes(task.status)) : true;
  const derivedStatus = process.status === "Completed" ? "Completed" : statusFor({ completed: requiredCompleted, total: requiredTasks.length || total });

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
  inProgress: processes.filter((item) => item.status === "In Progress" || item.status === "Almost Done").length,
  completed: processes.filter((item) => item.status === "Completed").length,
  docsPending: processes.filter((item) => !item.docsVerified).length,
  overdue: processes.filter((item) => item.tasks.some((task) => task.dueDate && new Date(task.dueDate) < new Date() && !task.completed)).length,
});

const getTemplates = async ({ type, includeInactive = false } = {}) => {
  const where = {
    ...(type ? { type: assertType(type) } : {}),
    ...(includeInactive ? {} : { isActive: true }),
  };
  const templates = await prisma.lifecycleTemplate.findMany({
    where,
    include: {
      tasks: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
    orderBy: [{ type: "asc" }, { isDefault: "desc" }, { name: "asc" }],
  });
  return templates.map(mapTemplate);
};

const createTemplate = async ({ actor, input }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage lifecycle templates");
    error.statusCode = 403;
    throw error;
  }

  const type = assertType(input.type);
  const name = String(input.name || "").trim();
  if (!name) {
    const error = new Error("Template name is required");
    error.statusCode = 400;
    throw error;
  }

  const template = await prisma.lifecycleTemplate.create({
    data: {
      name,
      type,
      description: input.description ? String(input.description).trim() : null,
      isDefault: Boolean(input.isDefault),
    },
    include: { tasks: true },
  });
  return mapTemplate(template);
};

const updateTemplate = async ({ actor, templateId, input }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage lifecycle templates");
    error.statusCode = 403;
    throw error;
  }

  const data = {};
  if (input.name !== undefined) {
    data.name = String(input.name).trim();
    if (!data.name) {
      const error = new Error("Template name is required");
      error.statusCode = 400;
      throw error;
    }
  }
  if (input.description !== undefined) data.description = input.description ? String(input.description).trim() : null;
  if (input.isActive !== undefined) data.isActive = Boolean(input.isActive);
  if (input.isDefault !== undefined) data.isDefault = Boolean(input.isDefault);

  const template = await prisma.lifecycleTemplate.update({
    where: { id: templateId },
    data,
    include: { tasks: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
  });
  return mapTemplate(template);
};

const addTemplateTask = async ({ actor, templateId, input }) => {
  if (!isPeopleRole(actor.role)) {
    const error = new Error("Only Admin and HR can manage lifecycle templates");
    error.statusCode = 403;
    throw error;
  }

  const title = String(input.title || "").trim();
  if (!title) {
    const error = new Error("Task title is required");
    error.statusCode = 400;
    throw error;
  }

  const template = await prisma.lifecycleTemplate.findUnique({ where: { id: templateId } });
  if (!template || !template.isActive) {
    const error = new Error("Lifecycle template not found");
    error.statusCode = 404;
    throw error;
  }

  const assigneeType = input.assigneeType || "Employee";
  if (!VALID_ASSIGNEE_TYPES.has(assigneeType)) {
    const error = new Error("Invalid lifecycle task assignee");
    error.statusCode = 400;
    throw error;
  }

  const dueDays = input.dueDays === undefined || input.dueDays === null || input.dueDays === "" ? null : Number(input.dueDays);
  if (dueDays !== null && (!Number.isInteger(dueDays) || dueDays < 0)) {
    const error = new Error("Due days must be a whole number greater than or equal to zero");
    error.statusCode = 400;
    throw error;
  }

  const sortOrder = input.sortOrder === undefined ? 0 : Number(input.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    const error = new Error("Task sort order must be a whole number greater than or equal to zero");
    error.statusCode = 400;
    throw error;
  }

  const task = await prisma.lifecycleTaskTemplate.create({
    data: {
      templateId,
      title,
      description: input.description ? String(input.description).trim() : null,
      assigneeType,
      assigneeRole: input.assigneeRole || null,
      assigneeDepartment: input.assigneeDepartment || null,
      required: input.required !== undefined ? Boolean(input.required) : true,
      requiresDocument: Boolean(input.requiresDocument),
      requiresApproval: Boolean(input.requiresApproval),
      dueDays,
      sortOrder,
    },
  });
  return mapTemplateTask(task);
};

const getDefaultTemplate = async (type) => {
  const template = await prisma.lifecycleTemplate.findFirst({
    where: { type, isActive: true },
    include: {
      tasks: {
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      },
    },
    orderBy: [{ isDefault: "desc" }, { id: "asc" }],
  });
  if (!template) {
    const error = new Error(`No active ${type} template exists`);
    error.statusCode = 400;
    throw error;
  }
  return template;
};

const ensureProcessForEmployee = async ({ employeeId, type, actor }) => {
  const existing = await prisma.lifecycleProcess.findFirst({
    where: { employeeId, type, status: { not: "Cancelled" } },
    include: processInclude,
    orderBy: [{ createdAt: "desc" }],
  });
  if (existing) return existing;

  return assignProcess({ actor, employeeId, type });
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
  if (normalizedTemplateId !== undefined && (!Number.isInteger(normalizedTemplateId) || normalizedTemplateId <= 0)) {
    const error = new Error("Valid lifecycle template id is required");
    error.statusCode = 400;
    throw error;
  }

  const template = normalizedTemplateId
    ? await prisma.lifecycleTemplate.findUnique({
        where: { id: normalizedTemplateId },
        include: { tasks: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
      })
    : await getDefaultTemplate(processType);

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
      startDate: startedAt,
      targetDate: targetAt,
      createdById: actor.id,
      tasks: {
        create: template.tasks.map((task) => ({
          taskTemplateId: task.id,
          title: task.title,
          description: task.description,
          assigneeType: task.assigneeType,
          assigneeRole: task.assigneeRole,
          assigneeDepartment: task.assigneeDepartment,
          required: task.required,
          requiresDocument: task.requiresDocument,
          requiresApproval: task.requiresApproval,
          dueDate: task.dueDays === null || task.dueDays === undefined ? null : new Date(startedAt.getTime() + Number(task.dueDays) * MS_PER_DAY),
        })),
      },
    },
    include: processInclude,
  });
  return process;
};

const getLifecycle = async ({ actor, type = "onboarding", ensureSelf = true }) => {
  const lifecycleType = assertType(type);
  const visibleIds = await getVisibleEmployeeIds(actor);

  if (ensureSelf && lifecycleType === "onboarding") {
    await Promise.all(visibleIds.map((employeeId) => ensureProcessForEmployee({ employeeId, type: lifecycleType, actor: isPeopleRole(actor.role) ? actor : { ...actor, role: "hr" } })));
  }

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
  if (process.employeeId === actor.id) return task.assigneeType === "Employee";
  if (task.requiresApproval && task.status === "In Review") return true;
  if (task.assigneeType === "Manager") return true;
  return false;
};

const updateTask = async ({ actor, taskId, completed, status, documentName, documentUrl, note, approve }) => {
  const task = await prisma.lifecycleTask.findUnique({
    where: { id: taskId },
    include: {
      process: { include: { employee: { select: employeeSelect } } },
      approvedBy: { select: { id: true, name: true } },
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
  if (approve !== undefined && task.requiresApproval) {
    if (approve && task.requiresDocument && !nextDocumentName) {
      const error = new Error("Required document must be uploaded before approval");
      error.statusCode = 400;
      throw error;
    }
    data.status = approve ? "Approved" : "In Review";
    data.approvedAt = approve ? new Date() : null;
    data.approvedById = approve ? actor.id : null;
    data.completedAt = approve ? new Date() : task.completedAt;
  } else if (status) {
    data.status = String(status);
    if (!VALID_TASK_STATUSES.has(data.status)) {
      const error = new Error("Invalid lifecycle task status");
      error.statusCode = 400;
      throw error;
    }
    if (["Completed", "Approved", "In Review"].includes(data.status) && task.requiresDocument && !nextDocumentName) {
      const error = new Error("Required document must be uploaded before completing this task");
      error.statusCode = 400;
      throw error;
    }
    data.completedAt = ["Completed", "Approved"].includes(data.status) ? new Date() : null;
  } else if (completed !== undefined) {
    if (completed && task.requiresDocument && !nextDocumentName) {
      const error = new Error("Required document must be uploaded before completing this task");
      error.statusCode = 400;
      throw error;
    }
    data.status = completed ? (task.requiresApproval ? "In Review" : "Completed") : "Pending";
    data.completedAt = completed ? new Date() : null;
    data.approvedAt = completed ? task.approvedAt : null;
    data.approvedById = completed ? task.approvedById : null;
  }

  const updated = await prisma.lifecycleTask.update({
    where: { id: taskId },
    data,
    include: {
      taskTemplate: true,
      approvedBy: { select: { id: true, name: true } },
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
  const requiredDone = completionScope.length ? completionScope.every((task) => ["Completed", "Approved"].includes(task.status)) : false;
  const anyStarted = process.tasks.some((task) => ["In Progress", "In Review", "Completed", "Approved"].includes(task.status));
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
  createTemplate,
  getLifecycle,
  getTemplates,
  getTaskDocumentFile,
  uploadTaskDocument,
  updateTask,
  updateTemplate,
  addTemplateTask,
};
