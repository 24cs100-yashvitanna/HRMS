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
    });
    return sendSuccess(res, 200, "Lifecycle processes fetched successfully", { lifecycle });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const getDefaultChecklist = async (req, res, next) => {
  try {
    const checklist = await lifecycleService.getDefaultChecklist({
      actor: req.employee,
      type: req.query.type || "onboarding",
    });
    return sendSuccess(res, 200, "Lifecycle checklist fetched successfully", { checklist });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const addDefaultChecklistItem = async (req, res, next) => {
  try {
    if (!req.body?.title || !String(req.body.title).trim()) return sendError(res, 400, "Checklist item title is required");
    const item = await lifecycleService.addDefaultChecklistItem({
      actor: req.employee,
      type: req.body?.type || req.query.type || "onboarding",
      input: req.body,
    });
    return sendSuccess(res, 201, "Lifecycle checklist item created successfully", { item });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const updateDefaultChecklistItem = async (req, res, next) => {
  try {
    const itemId = parseId(req.params.id);
    if (!itemId) return sendError(res, 400, "Valid checklist item id is required");
    const item = await lifecycleService.updateDefaultChecklistItem({
      actor: req.employee,
      type: req.body?.type || req.query.type || "onboarding",
      itemId,
      input: req.body || {},
    });
    return sendSuccess(res, 200, "Lifecycle checklist item updated successfully", { item });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const deleteDefaultChecklistItem = async (req, res, next) => {
  try {
    const itemId = parseId(req.params.id);
    if (!itemId) return sendError(res, 400, "Valid checklist item id is required");
    const item = await lifecycleService.deleteDefaultChecklistItem({
      actor: req.employee,
      type: req.query.type || req.body?.type || "onboarding",
      itemId,
    });
    return sendSuccess(res, 200, "Lifecycle checklist item deleted successfully", { item });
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
  assignProcess,
  getLifecycle,
  getDefaultChecklist,
  addDefaultChecklistItem,
  updateDefaultChecklistItem,
  deleteDefaultChecklistItem,
  downloadTaskDocument,
  uploadTaskDocument,
  updateTask,
};
