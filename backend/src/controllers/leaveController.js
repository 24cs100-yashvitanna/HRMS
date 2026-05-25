const leaveService = require("../services/leaveService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateLeaveRequestInput } = require("../utils/validation");

const parseRequestId = (id) => {
  const requestId = Number(id);
  return Number.isInteger(requestId) && requestId > 0 ? requestId : null;
};

const getLeaveRequests = async (req, res, next) => {
  try {
    const leaveRequests = await leaveService.getLeaveRequests({
      role: req.employee.role,
      employeeId: req.employee.id,
    });

    return sendSuccess(res, 200, "Leave requests fetched successfully", { leaveRequests });
  } catch (error) {
    return next(error);
  }
};

const createLeaveRequest = async (req, res, next) => {
  try {
    const { type, startDate, endDate, reason } = req.body;
    const errors = validateLeaveRequestInput({ type, startDate, endDate, reason });

    if (errors.length) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const leaveRequest = await leaveService.createLeaveRequest({
      employeeId: req.employee.id,
      type,
      startDate,
      endDate,
      reason,
    });

    return sendSuccess(res, 201, "Leave request created successfully", { leaveRequest });
  } catch (error) {
    return next(error);
  }
};

const approveLeaveRequest = async (req, res, next) => {
  try {
    const requestId = parseRequestId(req.params.id);

    if (!requestId) {
      return sendError(res, 400, "Valid leave request id is required");
    }

    const leaveRequest = await leaveService.approveLeaveRequest({
      requestId,
      employeeId: req.employee.id,
      approverName: req.employee.name,
      comment: req.body?.comment || "",
    });

    return sendSuccess(res, 200, "Leave request approved successfully", { leaveRequest });
  } catch (error) {
    if (error.statusCode) {
      return sendError(res, error.statusCode, error.message);
    }

    return next(error);
  }
};

const rejectLeaveRequest = async (req, res, next) => {
  try {
    const requestId = parseRequestId(req.params.id);

    if (!requestId) {
      return sendError(res, 400, "Valid leave request id is required");
    }

    const leaveRequest = await leaveService.rejectLeaveRequest({
      requestId,
      employeeId: req.employee.id,
      approverName: req.employee.name,
      comment: req.body?.comment || "",
    });

    return sendSuccess(res, 200, "Leave request rejected successfully", { leaveRequest });
  } catch (error) {
    if (error.statusCode) {
      return sendError(res, error.statusCode, error.message);
    }

    return next(error);
  }
};

module.exports = {
  getLeaveRequests,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
};