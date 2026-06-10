const express = require("express");

const meetingController = require("../controllers/meetingController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/options", meetingController.getMeetingOptions);
router.get("/notifications", meetingController.getNotifications);
router.patch("/notifications/read-all", meetingController.markAllNotificationsRead);
router.patch("/notifications/:id/read", meetingController.markNotificationRead);
router.get("/", meetingController.getMeetings);
router.post("/", meetingController.createMeeting);
router.get("/:id", meetingController.getMeetingById);
router.put("/:id", meetingController.updateMeeting);
router.patch("/:id/cancel", meetingController.cancelMeeting);

module.exports = router;
