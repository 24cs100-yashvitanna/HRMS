const express = require("express");

const performanceController = require("../controllers/performanceController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", performanceController.getPerformance);
router.post("/cycles", performanceController.createCycle);
router.patch("/cycles/:id", performanceController.updateCycle);
router.get("/parameters", performanceController.listParameters);
router.post("/parameters", performanceController.createParameter);
router.patch("/parameters/:id", performanceController.updateParameter);
router.patch("/reviews/:id/self", performanceController.submitSelfAssessment);
router.patch("/reviews/:id/draft", performanceController.saveManagerDraft);
router.patch("/reviews/:id/manager", performanceController.submitManagerAssessment);
router.patch("/reviews/:id/share", performanceController.shareReview);
router.patch("/reviews/:id/reminder", performanceController.sendReminder);

module.exports = router;
