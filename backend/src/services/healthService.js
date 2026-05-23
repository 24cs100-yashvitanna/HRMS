const getHealthStatus = () => ({
  success: true,
  message: "HRMS backend API is running",
  timestamp: new Date().toISOString(),
});

module.exports = {
  getHealthStatus,
};
