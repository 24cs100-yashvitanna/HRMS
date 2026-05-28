const express = require("express");

const leaveController = require("../controllers/leaveController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", leaveController.getLeaveRequests);
router.post("/", leaveController.createLeaveRequest);
router.patch("/:id/approve", leaveController.approveLeaveRequest);
router.patch("/:id/reject", leaveController.rejectLeaveRequest);

module.exports = router;
