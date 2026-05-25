const jwt = require("jsonwebtoken");

const env = require("../config/env");

const generateToken = (employee) => {
  return jwt.sign(
    {
      id: employee.id,
      email: employee.email,
      role: employee.role,
    },
    env.jwtSecret,
    { expiresIn: "1d" }
  );
};

module.exports = {
  generateToken,
};
