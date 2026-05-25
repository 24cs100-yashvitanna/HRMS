const express = require("express");

const leaveController = require("../controllers/leaveController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", leaveController.getLeaveRequests);
router.post("/", leaveController.createLeaveRequest);
router.patch("/:id/approve", authorizeRoles("admin", "hr"), leaveController.approveLeaveRequest);
router.patch("/:id/reject", authorizeRoles("admin", "hr"), leaveController.rejectLeaveRequest);

module.exports = router;