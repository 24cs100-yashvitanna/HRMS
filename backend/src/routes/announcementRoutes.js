const express = require("express");

const announcementController = require("../controllers/announcementController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", announcementController.getAnnouncements);
router.post("/", authorizeRoles("admin", "hr"), announcementController.createAnnouncement);
router.put("/:id", authorizeRoles("admin", "hr"), announcementController.updateAnnouncement);
router.delete("/:id", authorizeRoles("admin", "hr"), announcementController.deleteAnnouncement);

module.exports = router;
