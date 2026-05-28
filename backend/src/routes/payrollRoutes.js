const express = require("express");

const payrollController = require("../controllers/payrollController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", payrollController.getPayrollSummary);
router.get("/items", payrollController.getPayrollItems);
router.get("/payslips/:id", payrollController.getPayslip);
router.get("/runs", authorizeRoles("admin", "hr"), payrollController.getPayrollRuns);
router.post("/runs/generate", authorizeRoles("admin", "hr"), payrollController.generatePayroll);
router.patch("/runs/:id/paid", authorizeRoles("admin", "hr"), payrollController.markRunPaid);

module.exports = router;
