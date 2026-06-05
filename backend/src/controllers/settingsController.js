const settingsService = require("../services/settingsService");
const { sendSuccess } = require("../utils/apiResponse");

const getSettings = async (req, res, next) => {
  try {
    const settings = await settingsService.getSettings();
    return sendSuccess(res, 200, "Settings fetched successfully", { settings });
  } catch (error) {
    return next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const settings = await settingsService.updateSettings(req.body || {});
    return sendSuccess(res, 200, "Settings updated successfully", { settings });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getSettings,
  updateSettings,
};
