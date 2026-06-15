const jwt = require("jsonwebtoken");

const env = require("../config/env");
const authService = require("../services/authService");
const { sendError } = require("../utils/apiResponse");

const normalizeRole = (role) => {
  if (typeof role !== "string") {
    return "employee";
  }

  return role.trim().toLowerCase();
};

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return sendError(res, 401, "Authorization token is required");
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, env.jwtSecret, {
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    });
    const employee = await authService.getEmployeeById(decoded.id);

    if (!employee || Number(decoded.tokenVersion || 0) !== Number(employee.tokenVersion || 0)) {
      return sendError(res, 401, "Invalid authorization token");
    }

    req.employee = employee;
    return next();
  } catch (error) {
    return sendError(res, 401, "Invalid or expired authorization token");
  }
};

const authorizeRoles = (...allowedRoles) => {
  const normalizedAllowedRoles = allowedRoles.map(normalizeRole);

  return (req, res, next) => {
    if (!req.employee) {
      return sendError(res, 401, "Unauthorized");
    }

    if (!normalizedAllowedRoles.includes(normalizeRole(req.employee.role))) {
      return sendError(res, 403, "You do not have permission to perform this action");
    }

    return next();
  };
};

module.exports = {
  protect,
  authorizeRoles,
};
