const express = require("express");

const employeeController = require("../controllers/employeeController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", authorizeRoles("admin", "hr"), employeeController.getEmployees);
router.get("/:id", authorizeRoles("admin", "hr"), employeeController.getEmployeeById);
router.post("/", authorizeRoles("admin", "hr"), employeeController.createEmployee);
router.put("/:id", authorizeRoles("admin", "hr"), employeeController.updateEmployee);

module.exports = router;
