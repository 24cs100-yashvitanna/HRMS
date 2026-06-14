const reportService = require("../services/reportService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const getReportsDashboard = async (req, res, next) => {
  try {
    const reports = await reportService.getReportDashboard({ actor: req.employee });
    return sendSuccess(res, 200, "Reports dashboard fetched successfully", { reports });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const getReport = async (req, res, next) => {
  try {
    const report = await reportService.getReport({ actor: req.employee, type: req.params.type, query: req.query });
    return sendSuccess(res, 200, "Report fetched successfully", { report });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const exportReport = async (req, res, next) => {
  try {
    const file = await reportService.buildExport({
      actor: req.employee,
      type: req.params.type,
      format: req.query.format,
      query: req.query,
    });

    res.setHeader("Content-Type", file.contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
    return res.send(file.buffer);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  exportReport,
  getReport,
  getReportsDashboard,
};
