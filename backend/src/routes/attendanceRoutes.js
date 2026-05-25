const express = require("express");

const attendanceController = require("../controllers/attendanceController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/history", attendanceController.getAttendanceHistory);
router.post("/check-in", attendanceController.checkIn);
router.post("/check-out", attendanceController.checkOut);

module.exports = router;