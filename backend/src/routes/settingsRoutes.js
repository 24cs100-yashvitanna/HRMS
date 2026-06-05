const express = require("express");

const settingsController = require("../controllers/settingsController");
const { authorizeRoles, protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", settingsController.getSettings);
router.put("/", authorizeRoles("admin"), settingsController.updateSettings);

module.exports = router;
