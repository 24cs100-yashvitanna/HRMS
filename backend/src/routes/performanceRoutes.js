const express = require("express");

const performanceController = require("../controllers/performanceController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", performanceController.getPerformance);
router.post("/cycles", performanceController.createCycle);
router.patch("/cycles/:id", performanceController.updateCycle);
router.patch("/reviews/:id/self", performanceController.submitSelfAssessment);
router.patch("/reviews/:id/manager", performanceController.submitManagerAssessment);

module.exports = router;
