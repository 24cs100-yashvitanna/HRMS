const express = require("express");

const onboardingController = require("../controllers/onboardingController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", onboardingController.getOnboarding);
router.patch("/tasks/:id", onboardingController.updateTask);

module.exports = router;
