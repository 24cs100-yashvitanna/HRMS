const announcementService = require("../services/announcementService");
const { sendError, sendSuccess } = require("../utils/apiResponse");

const getAnnouncements = async (req, res, next) => {
  try {
    const announcements = await announcementService.getAnnouncements({
      employee: req.employee,
      includeInactive: req.query.includeInactive === "true",
    });

    return sendSuccess(res, 200, "Announcements fetched successfully", { announcements });
  } catch (error) {
    return next(error);
  }
};

const createAnnouncement = async (req, res, next) => {
  try {
    const errors = announcementService.validateAnnouncement(req.body || {});
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const announcement = await announcementService.createAnnouncement({
      actor: req.employee,
      ...req.body,
    });

    return sendSuccess(res, 201, "Announcement created successfully", { announcement });
  } catch (error) {
    return next(error);
  }
};

const updateAnnouncement = async (req, res, next) => {
  try {
    const errors = announcementService.validateAnnouncementUpdate(req.body || {});
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const announcement = await announcementService.updateAnnouncement({
      actor: req.employee,
      id: req.params.id,
      data: req.body || {},
    });

    return sendSuccess(res, 200, "Announcement updated successfully", { announcement });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const deleteAnnouncement = async (req, res, next) => {
  try {
    await announcementService.deleteAnnouncement({
      actor: req.employee,
      id: req.params.id,
    });

    return sendSuccess(res, 200, "Announcement deleted successfully");
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  getAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
};
