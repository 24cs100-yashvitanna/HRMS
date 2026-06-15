const express = require("express");

const chatbotController = require("../controllers/chatbotController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);
router.get("/capabilities", chatbotController.getCapabilities);
router.post("/", chatbotController.chat);

module.exports = router;
