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
  jwtIssuer: process.env.JWT_ISSUER || "futurrizon-hrms",
  jwtAudience: process.env.JWT_AUDIENCE || "futurrizon-hrms-web",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  resetTokenMinutes: optionalNumber("RESET_TOKEN_MINUTES", 30),
  inviteTokenHours: optionalNumber("INVITE_TOKEN_HOURS", 72),
  maxLoginAttempts: optionalNumber("MAX_LOGIN_ATTEMPTS", 5),
  lockoutMinutes: optionalNumber("LOCKOUT_MINUTES", 15),
  logLevel: process.env.LOG_LEVEL || "info",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434",
  ollamaModel: process.env.OLLAMA_MODEL || "llama3.1:8b",
  ollamaTimeoutMs: optionalNumber("OLLAMA_TIMEOUT_MS", 120000),
  policyStorageRoot: process.env.POLICY_STORAGE_ROOT || null,
  mailProvider: process.env.MAIL_PROVIDER || "console",
  mailFrom: process.env.MAIL_FROM || "HRMS <no-reply@localhost>",
  brevo: {
    apiKey: process.env.BREVO_API_KEY || null,
    apiUrl: process.env.BREVO_API_URL || "https://api.brevo.com/v3/smtp/email",
    timeoutMs: optionalNumber("BREVO_API_TIMEOUT_MS", 20000),
  },
  smtp: {
    host: process.env.SMTP_HOST || null,
    port: optionalNumber("SMTP_PORT", 587),
    secure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
    user: process.env.SMTP_USER || null,
    password: process.env.SMTP_PASSWORD || null,
    connectionTimeout: optionalNumber("SMTP_CONNECTION_TIMEOUT_MS", 10000),
    greetingTimeout: optionalNumber("SMTP_GREETING_TIMEOUT_MS", 10000),
    socketTimeout: optionalNumber("SMTP_SOCKET_TIMEOUT_MS", 20000),
  },
};

module.exports = env;
