const dashboardService = require("../services/dashboardService");
const { sendSuccess } = require("../utils/apiResponse");

const getDashboard = async (req, res, next) => {
  try {
    const dashboard = await dashboardService.getDashboard(req.employee);
    return sendSuccess(res, 200, "Dashboard fetched successfully", { dashboard });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getDashboard,
};
