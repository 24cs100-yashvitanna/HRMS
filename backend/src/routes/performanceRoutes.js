const express = require("express");

const performanceController = require("../controllers/performanceController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", performanceController.getPerformance);
router.get("/notifications", performanceController.getNotifications);
router.patch("/notifications/read-all", performanceController.markAllNotificationsRead);
router.patch("/notifications/:id/read", performanceController.markNotificationRead);
router.get("/parameters", performanceController.listParameters);
router.post("/parameters", performanceController.createParameter);
router.patch("/parameters/:id", performanceController.updateParameter);
router.patch("/reviews/:id/draft", performanceController.saveManagerDraft);
router.patch("/reviews/:id/manager", performanceController.submitManagerAssessment);
router.patch("/reviews/:id/share", performanceController.shareReview);
router.patch("/reviews/:id/acknowledge", performanceController.acknowledgeReview);
router.patch("/reviews/:id/reopen", performanceController.reopenReview);
router.patch("/reviews/:id/reminder", performanceController.sendReminder);

module.exports = router;
