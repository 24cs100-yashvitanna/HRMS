const { sendError } = require("../utils/apiResponse");
const env = require("../config/env");

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  const exposeMessage = statusCode < 500 || env.nodeEnv !== "production";
  const message = exposeMessage ? err.message : "Internal server error";

  const logPayload = {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    message: err.message,
  };

  if (statusCode >= 500) {
    console.error("Request failed", {
      ...logPayload,
      stack: env.nodeEnv === "production" ? undefined : err.stack,
    });
  } else if (env.nodeEnv !== "production") {
    console.warn("Request warning", logPayload);
  }

  return sendError(res, statusCode, message || "Internal server error");
};

module.exports = errorHandler;
