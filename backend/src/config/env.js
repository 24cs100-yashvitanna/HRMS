const requiredEnvVars = ["DATABASE_URL", "JWT_SECRET"];

requiredEnvVars.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
});

const optionalNumber = (key, fallback) => {
  const value = process.env[key];
  if (value === undefined || value === null || String(value).trim() === "") return fallback;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`Invalid numeric environment variable: ${key}`);
  return number;
};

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
  mailProvider: process.env.MAIL_PROVIDER || "console",
  mailFrom: process.env.MAIL_FROM || "HRMS <no-reply@localhost>",
  smtp: {
    host: process.env.SMTP_HOST || null,
    port: optionalNumber("SMTP_PORT", 587),
    secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
    user: process.env.SMTP_USER || null,
    password: process.env.SMTP_PASSWORD || null,
  },
};

module.exports = env;
