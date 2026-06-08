const performanceService = require("../services/performanceService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getPerformance = async (req, res, next) => {
  try {
    const performance = await performanceService.getPerformance({
      actor: req.employee,
      month: req.query.month,
    });
    return sendSuccess(res, 200, "Performance reviews fetched successfully", { performance });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const submitManagerAssessment = async (req, res, next) => {
  try {
    const reviewId = parseId(req.params.id);
    if (!reviewId) return sendError(res, 400, "Valid review id is required");
    const review = await performanceService.submitManagerAssessment({ actor: req.employee, reviewId, input: req.body || {} });
    return sendSuccess(res, 200, "Manager assessment submitted successfully", { review });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const saveManagerDraft = async (req, res, next) => {
  try {
    const reviewId = parseId(req.params.id);
    if (!reviewId) return sendError(res, 400, "Valid review id is required");
    const review = await performanceService.saveManagerDraft({ actor: req.employee, reviewId, input: req.body || {} });
    return sendSuccess(res, 200, "Performance draft saved successfully", { review });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const shareReview = async (req, res, next) => {
  try {
    const reviewId = parseId(req.params.id);
    if (!reviewId) return sendError(res, 400, "Valid review id is required");
    const review = await performanceService.shareReview({ actor: req.employee, reviewId });
    return sendSuccess(res, 200, "Performance feedback shared successfully", { review });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const sendReminder = async (req, res, next) => {
  try {
    const reviewId = parseId(req.params.id);
    if (!reviewId) return sendError(res, 400, "Valid review id is required");
    const review = await performanceService.sendReminder({ actor: req.employee, reviewId });
    return sendSuccess(res, 200, "Performance reminder recorded successfully", { review });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const listParameters = async (req, res, next) => {
  try {
    const parameters = await performanceService.listParameters(req.employee);
    return sendSuccess(res, 200, "Performance parameters fetched successfully", { parameters });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const createParameter = async (req, res, next) => {
  try {
    const parameter = await performanceService.saveParameter({ actor: req.employee, input: req.body || {} });
    return sendSuccess(res, 201, "Performance parameter saved successfully", { parameter });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const updateParameter = async (req, res, next) => {
  try {
    const parameterId = parseId(req.params.id);
    if (!parameterId) return sendError(res, 400, "Valid parameter id is required");
    const parameter = await performanceService.saveParameter({ actor: req.employee, input: req.body || {}, parameterId });
    return sendSuccess(res, 200, "Performance parameter updated successfully", { parameter });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  getPerformance,
  createParameter,
  listParameters,
  saveManagerDraft,
  sendReminder,
  shareReview,
  submitManagerAssessment,
  updateParameter,
};
