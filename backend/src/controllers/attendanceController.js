const attendanceService = require("../services/attendanceService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const getRequestAudit = (req) => ({
  ip: req.ip || req.socket?.remoteAddress || null,
  userAgent: req.get("user-agent") || null,
});

const getAttendanceHistory = async (req, res, next) => {
  try {
    const attendance = await attendanceService.getHistory({
      actor: req.employee,
    });

    return sendSuccess(res, 200, "Attendance history fetched successfully", { attendance });
  } catch (error) {
    return next(error);
  }
};

const checkIn = async (req, res, next) => {
  try {
    const attendance = await attendanceService.checkIn({
      employeeId: req.employee.id,
      location: req.body,
      requestAudit: getRequestAudit(req),
    });

    return sendSuccess(res, 201, "Checked in successfully", { attendance });
  } catch (error) {
    if (error.statusCode) {
      return sendError(res, error.statusCode, error.message);
    }

    return next(error);
  }
};

const checkOut = async (req, res, next) => {
  try {
    const attendance = await attendanceService.checkOut({
      employeeId: req.employee.id,
      location: req.body,
      requestAudit: getRequestAudit(req),
    });

    return sendSuccess(res, 200, "Checked out successfully", { attendance });
  } catch (error) {
    if (error.statusCode) {
      return sendError(res, error.statusCode, error.message);
    }

    return next(error);
  }
};

module.exports = {
  getAttendanceHistory,
  checkIn,
  checkOut,
};
