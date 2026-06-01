const onboardingService = require("../services/onboardingService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getOnboarding = async (req, res, next) => {
  try {
    const onboarding = await onboardingService.getOnboarding({ actor: req.employee });
    return sendSuccess(res, 200, "Onboarding fetched successfully", { onboarding });
  } catch (error) {
    return next(error);
  }
};

const updateTask = async (req, res, next) => {
  try {
    const itemId = parseId(req.params.id);
    if (!itemId) return sendError(res, 400, "Valid onboarding task id is required");

    const task = await onboardingService.updateTask({
      actor: req.employee,
      itemId,
      completed: Boolean(req.body?.completed),
      note: req.body?.note,
    });

    return sendSuccess(res, 200, "Onboarding task updated successfully", { task });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  getOnboarding,
  updateTask,
};
