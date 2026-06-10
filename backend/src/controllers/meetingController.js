const meetingService = require("../services/meetingService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateMeetingInput } = require("../utils/meetingValidation");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getMeetings = async (req, res, next) => {
  try {
    const result = await meetingService.getMeetings({ actor: req.employee, query: req.query });
    return sendSuccess(res, 200, "Meetings fetched successfully", result);
  } catch (error) {
    return next(error);
  }
};

const getMeetingOptions = async (req, res, next) => {
  try {
    const options = await meetingService.getMeetingOptions({ actor: req.employee });
    return sendSuccess(res, 200, "Meeting participant options fetched successfully", { options });
  } catch (error) {
    return next(error);
  }
};

const getMeetingById = async (req, res, next) => {
  try {
    const meetingId = parseId(req.params.id);
    if (!meetingId) return sendError(res, 400, "Valid meeting id is required");
    const meeting = await meetingService.getMeetingById({ actor: req.employee, meetingId });
    return sendSuccess(res, 200, "Meeting fetched successfully", { meeting });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const createMeeting = async (req, res, next) => {
  try {
    const { errors, value } = validateMeetingInput(req.body);
    if (errors.length) return sendError(res, 400, "Validation failed", errors);
    const meeting = await meetingService.createMeeting({ actor: req.employee, input: value });
    return sendSuccess(res, 201, "Meeting created successfully", { meeting });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const updateMeeting = async (req, res, next) => {
  try {
    const meetingId = parseId(req.params.id);
    if (!meetingId) return sendError(res, 400, "Valid meeting id is required");
    const { errors, value } = validateMeetingInput(req.body, { partial: true });
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const existing = await meetingService.getMeetingById({ actor: req.employee, meetingId });
    const mergedStartAt = value.startAt || existing.startAt;
    const mergedEndAt = value.endAt || existing.endAt;
    if (new Date(mergedEndAt) <= new Date(mergedStartAt)) {
      return sendError(res, 400, "Meeting end time must be after start time");
    }

    const meeting = await meetingService.updateMeeting({ actor: req.employee, meetingId, input: value });
    return sendSuccess(res, 200, "Meeting updated successfully", { meeting });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const cancelMeeting = async (req, res, next) => {
  try {
    const meetingId = parseId(req.params.id);
    if (!meetingId) return sendError(res, 400, "Valid meeting id is required");
    const meeting = await meetingService.cancelMeeting({ actor: req.employee, meetingId });
    return sendSuccess(res, 200, "Meeting cancelled successfully", { meeting });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const getNotifications = async (req, res, next) => {
  try {
    const result = await meetingService.getNotifications({
      actor: req.employee,
      unreadOnly: req.query.unread === "true",
      take: req.query.take,
    });
    return sendSuccess(res, 200, "Meeting notifications fetched successfully", result);
  } catch (error) {
    return next(error);
  }
};

const markNotificationRead = async (req, res, next) => {
  try {
    const notificationId = parseId(req.params.id);
    if (!notificationId) return sendError(res, 400, "Valid notification id is required");
    await meetingService.markNotificationRead({ actor: req.employee, notificationId });
    return sendSuccess(res, 200, "Meeting notification marked as read");
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const markAllNotificationsRead = async (req, res, next) => {
  try {
    const result = await meetingService.markAllNotificationsRead({ actor: req.employee });
    return sendSuccess(res, 200, "Meeting notifications marked as read", { updated: result.count });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  cancelMeeting,
  createMeeting,
  getMeetingById,
  getMeetingOptions,
  getMeetings,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateMeeting,
};
