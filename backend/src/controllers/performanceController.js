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
      cycleId: req.query.cycleId,
    });
    return sendSuccess(res, 200, "Performance reviews fetched successfully", { performance });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const createCycle = async (req, res, next) => {
  try {
    const cycle = await performanceService.createCycle({ actor: req.employee, input: req.body || {} });
    return sendSuccess(res, 201, "Performance review cycle created successfully", { cycle });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const updateCycle = async (req, res, next) => {
  try {
    const cycleId = parseId(req.params.id);
    if (!cycleId) return sendError(res, 400, "Valid cycle id is required");
    const cycle = await performanceService.updateCycle({ actor: req.employee, cycleId, input: req.body || {} });
    return sendSuccess(res, 200, "Performance review cycle updated successfully", { cycle });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const submitSelfAssessment = async (req, res, next) => {
  try {
    const reviewId = parseId(req.params.id);
    if (!reviewId) return sendError(res, 400, "Valid review id is required");
    const review = await performanceService.submitSelfAssessment({ actor: req.employee, reviewId, input: req.body || {} });
    return sendSuccess(res, 200, "Self-assessment submitted successfully", { review });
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

module.exports = {
  createCycle,
  getPerformance,
  submitManagerAssessment,
  submitSelfAssessment,
  updateCycle,
};
