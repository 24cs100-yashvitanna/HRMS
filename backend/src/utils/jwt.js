const jwt = require("jsonwebtoken");

const env = require("../config/env");

const generateToken = (employee) => {
  return jwt.sign(
    {
      id: employee.id,
      email: employee.email,
      role: employee.role,
      tokenVersion: employee.tokenVersion || 0,
    },
    env.jwtSecret,
    {
      expiresIn: env.jwtExpiresIn,
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    }
  );
};

module.exports = {
  generateToken,
};
