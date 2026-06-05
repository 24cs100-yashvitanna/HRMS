const prisma = require("../database/prisma");

const getHealthStatus = () => ({
  success: true,
  message: "HRMS backend API is running",
  timestamp: new Date().toISOString(),
});

const getReadinessStatus = async () => {
  const startedAt = Date.now();
  await prisma.$queryRaw`SELECT 1`;

  return {
    success: true,
    message: "HRMS backend API is ready",
    checks: {
      database: {
        status: "ok",
        latencyMs: Date.now() - startedAt,
      },
    },
    timestamp: new Date().toISOString(),
  };
};

module.exports = {
  getHealthStatus,
  getReadinessStatus,
};
