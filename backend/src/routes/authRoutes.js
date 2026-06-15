const express = require("express");

const authController = require("../controllers/authController");
const { protect } = require("../middleware/authMiddleware");
const { createRateLimit } = require("../middleware/rateLimit");

const router = express.Router();
const authRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: "Too many authentication attempts. Try again later.",
});

router.post("/login", authRateLimit, authController.login);
router.post("/forgot-password", authRateLimit, authController.forgotPassword);
router.post("/set-password", authRateLimit, authController.setPassword);
router.get("/me", protect, authController.me);

module.exports = router;
