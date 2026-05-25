const attendanceService = require("../services/attendanceService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const getAttendanceHistory = async (req, res, next) => {
  try {
    const attendance = await attendanceService.getHistory({
      role: req.employee.role,
      employeeId: req.employee.id,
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
      employee: req.employee,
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