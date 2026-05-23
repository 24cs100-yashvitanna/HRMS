const healthService = require("../services/healthService");

const getHealth = (req, res) => {
  res.status(200).json(healthService.getHealthStatus());
};

module.exports = {
  getHealth,
};
