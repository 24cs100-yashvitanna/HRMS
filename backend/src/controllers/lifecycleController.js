const lifecycleService = require("../services/lifecycleService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getLifecycle = async (req, res, next) => {
  try {
    const lifecycle = await lifecycleService.getLifecycle({
      actor: req.employee,
      type: req.query.type || "onboarding",
      ensureSelf: req.query.ensureSelf !== "false",
    });
    return sendSuccess(res, 200, "Lifecycle processes fetched successfully", { lifecycle });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const getTemplates = async (req, res, next) => {
  try {
    const templates = await lifecycleService.getTemplates({
      type: req.query.type,
      includeInactive: req.query.includeInactive === "true",
    });
    return sendSuccess(res, 200, "Lifecycle templates fetched successfully", { templates });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const createTemplate = async (req, res, next) => {
  try {
    if (!req.body?.name) return sendError(res, 400, "Template name is required");
    const template = await lifecycleService.createTemplate({ actor: req.employee, input: req.body });
    return sendSuccess(res, 201, "Lifecycle template created successfully", { template });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const updateTemplate = async (req, res, next) => {
  try {
    const templateId = parseId(req.params.id);
    if (!templateId) return sendError(res, 400, "Valid template id is required");
    const template = await lifecycleService.updateTemplate({ actor: req.employee, templateId, input: req.body || {} });
    return sendSuccess(res, 200, "Lifecycle template updated successfully", { template });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const addTemplateTask = async (req, res, next) => {
  try {
    const templateId = parseId(req.params.id);
    if (!templateId) return sendError(res, 400, "Valid template id is required");
    if (!req.body?.title) return sendError(res, 400, "Task title is required");
    const task = await lifecycleService.addTemplateTask({ actor: req.employee, templateId, input: req.body });
    return sendSuccess(res, 201, "Lifecycle template task created successfully", { task });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const assignProcess = async (req, res, next) => {
  try {
    const employeeId = parseId(req.body?.employeeId);
    if (!employeeId) return sendError(res, 400, "Valid employee id is required");
    const process = await lifecycleService.assignProcess({
      actor: req.employee,
      employeeId,
      type: req.body?.type,
      templateId: req.body?.templateId ? Number(req.body.templateId) : undefined,
      startDate: req.body?.startDate,
      targetDate: req.body?.targetDate,
    });
    return sendSuccess(res, 201, "Lifecycle process assigned successfully", { process });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const taskId = parseId(req.params.id);
    if (!taskId) return sendError(res, 400, "Valid lifecycle task id is required");
    const task = await lifecycleService.updateTask({
      actor: req.employee,
      taskId,
      completed: req.body?.completed,
      status: req.body?.status,
      documentName: req.body?.documentName,
      documentUrl: req.body?.documentUrl,
      note: req.body?.note,
      approve: req.body?.approve,
    });
    return sendSuccess(res, 200, "Lifecycle task updated successfully", { task });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const uploadTaskDocument = async (req, res, next) => {
  try {
    const taskId = parseId(req.params.id);
    if (!taskId) return sendError(res, 400, "Valid lifecycle task id is required");
    const task = await lifecycleService.uploadTaskDocument({
      actor: req.employee,
      taskId,
      file: req.file,
    });
    return sendSuccess(res, 200, "Lifecycle task document uploaded successfully", { task });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const downloadTaskDocument = async (req, res, next) => {
  try {
    const taskId = parseId(req.params.id);
    if (!taskId) return sendError(res, 400, "Valid lifecycle task id is required");
    const { task, absolutePath } = await lifecycleService.getTaskDocumentFile({
      actor: req.employee,
      taskId,
    });
    res.setHeader("Content-Disposition", `attachment; filename="${String(task.documentName || "document").replace(/"/g, "")}"`);
    return res.sendFile(absolutePath);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  addTemplateTask,
  assignProcess,
  createTemplate,
  getLifecycle,
  getTemplates,
  downloadTaskDocument,
  uploadTaskDocument,
  updateTask,
  updateTemplate,
};
