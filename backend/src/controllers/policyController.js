const fs = require("fs");

const policyService = require("../services/policyService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const removeUploadedFile = (file) => {
  if (!file?.path) return;
  fs.promises.unlink(file.path).catch(() => {});
};

const getPolicies = async (req, res, next) => {
  try {
    const policies = await policyService.getPolicies();
    return sendSuccess(res, 200, "Policies fetched successfully", { policies });
  } catch (error) {
    return next(error);
  }
};

const getPolicyById = async (req, res, next) => {
  try {
    const policy = await policyService.getPolicyById(req.params.id);
    return sendSuccess(res, 200, "Policy fetched successfully", { policy });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const downloadPolicy = async (req, res, next) => {
  try {
    const policy = await policyService.getPolicyRecordById(req.params.id);
    const filePath = policyService.getPolicyFilePath(policy);
    const filename = policy.originalFileName || policy.title;

    res.setHeader("Content-Type", policy.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.sendFile(filePath);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const previewPolicy = async (req, res, next) => {
  try {
    const policy = await policyService.getPolicyRecordById(req.params.id);
    const filePath = policyService.getPolicyFilePath(policy);
    const filename = policy.originalFileName || policy.title;

    res.setHeader("Content-Type", policy.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    return res.sendFile(filePath);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const createPolicy = async (req, res, next) => {
  try {
    const errors = policyService.validatePolicy(req.body || {});
    if (errors.length) {
      removeUploadedFile(req.file);
      return sendError(res, 400, "Validation failed", errors);
    }

    const policy = await policyService.createPolicy({
      actor: req.employee,
      file: req.file,
      ...req.body,
    });

    return sendSuccess(res, 201, "Policy created successfully", { policy });
  } catch (error) {
    removeUploadedFile(req.file);
    return next(error);
  }
};

const updatePolicy = async (req, res, next) => {
  try {
    const errors = policyService.validatePolicy(req.body || {});
    if (errors.length) {
      removeUploadedFile(req.file);
      return sendError(res, 400, "Validation failed", errors);
    }

    const policy = await policyService.updatePolicy({
      actor: req.employee,
      id: req.params.id,
      file: req.file,
      ...req.body,
    });

    return sendSuccess(res, 200, "Policy updated successfully", { policy });
  } catch (error) {
    removeUploadedFile(req.file);
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const archivePolicy = async (req, res, next) => {
  try {
    const policy = await policyService.archivePolicy(req.params.id);
    return sendSuccess(res, 200, "Policy archived successfully", { policy });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const deletePolicy = async (req, res, next) => {
  try {
    const policy = await policyService.deletePolicy(req.params.id);
    return sendSuccess(res, 200, "Policy deleted successfully", { policy });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  getPolicies,
  getPolicyById,
  downloadPolicy,
  previewPolicy,
  createPolicy,
  updatePolicy,
  archivePolicy,
  deletePolicy,
};
