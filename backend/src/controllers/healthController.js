const healthService = require("../services/healthService");

const getHealth = (req, res) => {
  res.status(200).json(healthService.getHealthStatus());
};

const getReadiness = async (req, res, next) => {
  try {
    res.status(200).json(await healthService.getReadinessStatus());
  } catch (error) {
    error.statusCode = 503;
    error.message = "HRMS backend API is not ready";
    next(error);
  }
};

module.exports = {
  getHealth,
  getReadiness,
};
