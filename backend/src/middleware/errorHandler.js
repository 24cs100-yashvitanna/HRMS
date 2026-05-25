const { sendError } = require("../utils/apiResponse");

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);

  return sendError(res, statusCode, err.message || "Internal server error");
};

module.exports = errorHandler;
