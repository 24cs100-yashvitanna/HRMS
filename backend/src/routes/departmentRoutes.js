const express = require("express");

const departmentController = require("../controllers/departmentController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", departmentController.getDepartments);
router.post("/", authorizeRoles("admin"), departmentController.createDepartment);
router.put("/:id", authorizeRoles("admin"), departmentController.updateDepartment);
router.delete("/:id", authorizeRoles("admin"), departmentController.deleteDepartment);

module.exports = router;
