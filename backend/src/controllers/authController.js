const authService = require("../services/authService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateAuthInput } = require("../utils/validation");

const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const errors = validateAuthInput({ name, email, password }, { requireName: true });

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const result = await authService.registerEmployee({ name, email, password });

    return sendSuccess(res, 201, "Employee registered successfully", result);
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const errors = validateAuthInput({ email, password });

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const result = await authService.loginEmployee({ email, password });

    return sendSuccess(res, 200, "Login successful", result);
  } catch (error) {
    return next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return sendError(res, 400, "Validation failed", ["Valid email is required"]);
    }

    const result = await authService.requestPasswordReset({ email });
    return sendSuccess(res, 200, "If the account exists, a password reset link has been sent", result);
  } catch (error) {
    return next(error);
  }
};

const setPassword = async (req, res, next) => {
  try {
    const { token, type, password } = req.body || {};
    const errors = [];
    if (!token || typeof token !== "string") errors.push("Password token is required");
    if (type !== "invite" && type !== "reset") errors.push("Password token type is invalid");
    if (typeof password !== "string" || password.length < 12) errors.push("Password must be at least 12 characters");
    if (typeof password === "string" && !/[a-z]/.test(password)) errors.push("Password must contain a lowercase letter");
    if (typeof password === "string" && !/[A-Z]/.test(password)) errors.push("Password must contain an uppercase letter");
    if (typeof password === "string" && !/\d/.test(password)) errors.push("Password must contain a number");
    if (typeof password === "string" && !/[^a-zA-Z0-9]/.test(password)) errors.push("Password must contain a special character");

    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const result = await authService.setPassword({ token, type, password });
    return sendSuccess(res, 200, "Password updated successfully", result);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const me = async (req, res) => {
  return sendSuccess(res, 200, "Authenticated employee fetched successfully", {
    employee: req.employee,
  });
};

module.exports = {
  forgotPassword,
  register,
  login,
  me,
  setPassword,
};
