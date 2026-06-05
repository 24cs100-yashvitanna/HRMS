const requiredEnvVars = ["DATABASE_URL", "JWT_SECRET"];

requiredEnvVars.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
});

const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  clientUrls: [
    process.env.CLIENT_URL || "http://localhost:3000",
    ...(process.env.CLIENT_URLS ? process.env.CLIENT_URLS.split(",").map((url) => url.trim()).filter(Boolean) : []),
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ],
  jwtSecret: process.env.JWT_SECRET,
  logLevel: process.env.LOG_LEVEL || "info",
  policyStorageRoot: process.env.POLICY_STORAGE_ROOT || null,
};

module.exports = env;
