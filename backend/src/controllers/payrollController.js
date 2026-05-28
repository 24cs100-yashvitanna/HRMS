const payrollService = require("../services/payrollService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const parseId = (id) => {
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const getPayrollSummary = async (req, res, next) => {
  try {
    const payroll = await payrollService.getPayrollSummary({ actor: req.employee });
    return sendSuccess(res, 200, "Payroll summary fetched successfully", { payroll });
  } catch (error) {
    return next(error);
  }
};

const getPayrollRuns = async (req, res, next) => {
  try {
    const payrollRuns = await payrollService.getPayrollRuns();
    return sendSuccess(res, 200, "Payroll runs fetched successfully", { payrollRuns });
  } catch (error) {
    return next(error);
  }
};

const getPayrollItems = async (req, res, next) => {
  try {
    const payrollItems = await payrollService.getPayrollItems({
      actor: req.employee,
      period: req.query.period,
    });
    return sendSuccess(res, 200, "Payroll items fetched successfully", { payrollItems });
  } catch (error) {
    return next(error);
  }
};

const getPayslip = async (req, res, next) => {
  try {
    const payslip = await payrollService.getPayslip({
      actor: req.employee,
      id: req.params.id,
    });
    return sendSuccess(res, 200, "Payslip fetched successfully", { payslip });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const generatePayroll = async (req, res, next) => {
  try {
    const payrollRun = await payrollService.generatePayroll({
      period: req.body?.period,
      actor: req.employee,
    });
    return sendSuccess(res, 201, "Payroll generated successfully", { payrollRun });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const markRunPaid = async (req, res, next) => {
  try {
    const runId = parseId(req.params.id);
    if (!runId) return sendError(res, 400, "Valid payroll run id is required");

    const payrollRun = await payrollService.markRunPaid({
      runId,
      actor: req.employee,
    });
    return sendSuccess(res, 200, "Payroll run marked as paid", { payrollRun });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  getPayrollSummary,
  getPayrollRuns,
  getPayrollItems,
  getPayslip,
  generatePayroll,
  markRunPaid,
};
