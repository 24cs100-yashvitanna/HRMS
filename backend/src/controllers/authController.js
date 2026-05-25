const authService = require("../services/authService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateAuthInput } = require("../utils/validation");

const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const errors = validateAuthInput({ name, email, password }, { requireName: true });

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const result = await authService.registerEmployee({ name, email, password, role });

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

const me = async (req, res) => {
  return sendSuccess(res, 200, "Authenticated employee fetched successfully", {
    employee: req.employee,
  });
};

module.exports = {
  register,
  login,
  me,
};
