const express = require("express");

const payrollController = require("../controllers/payrollController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { sendError } = require("../utils/apiResponse");

const router = express.Router();

router.use(protect);
router.use((req, res, next) => {
  if (String(req.employee?.role || "").toLowerCase() === "admin") {
    return sendError(res, 403, "Administrators cannot access payroll");
  }
  return next();
});

router.get("/", payrollController.getPayrollSummary);
router.get("/items", payrollController.getPayrollItems);
router.get("/payslips/:id", payrollController.getPayslip);
router.get("/runs", authorizeRoles("hr"), payrollController.getPayrollRuns);
router.post("/runs/generate", authorizeRoles("hr"), payrollController.generatePayroll);
router.patch("/runs/:id/paid", authorizeRoles("hr"), payrollController.markRunPaid);

module.exports = router;
