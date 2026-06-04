const activityService = require("../services/activityService");
const { sendSuccess } = require("../utils/apiResponse");

const getActivityFeed = async (req, res, next) => {
  try {
    const activityFeed = await activityService.getActivityFeed({
      actor: req.employee,
      take: req.query.take,
    });

    return sendSuccess(res, 200, "Activity feed fetched successfully", { activityFeed });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getActivityFeed,
};
