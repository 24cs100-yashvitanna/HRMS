const express = require("express");

const reportController = require("../controllers/reportController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", reportController.getReportsDashboard);
router.get("/:type", reportController.getReport);
router.get("/:type/export", reportController.exportReport);

module.exports = router;
