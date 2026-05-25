const jwt = require("jsonwebtoken");

const env = require("../config/env");
const authService = require("../services/authService");

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authorization token is required",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, env.jwtSecret);
    const employee = await authService.getEmployeeById(decoded.id);

    if (!employee) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization token",
      });
    }

    req.employee = employee;
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authorization token",
    });
  }
};

module.exports = {
  protect,
};
