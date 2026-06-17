const express = require("express");

const employeeController = require("../controllers/employeeController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { uploadSingleEmployeeDocument } = require("../middleware/documentUpload");
const { uploadSingleEmployeeImport } = require("../middleware/employeeImportUpload");

const router = express.Router();

router.use(protect);

router.get("/", authorizeRoles("admin", "hr"), employeeController.getEmployees);
router.get("/import/template", authorizeRoles("admin", "hr"), employeeController.downloadImportTemplate);
router.post("/import", authorizeRoles("admin", "hr"), uploadSingleEmployeeImport, employeeController.importEmployees);
router.get("/:id", employeeController.getEmployeeById);
router.post("/", authorizeRoles("admin", "hr"), employeeController.createEmployee);
router.put("/:id", employeeController.updateEmployee);
router.delete("/:id", authorizeRoles("admin"), employeeController.forceDeleteEmployee);
router.get("/:id/documents", employeeController.getEmployeeDocuments);
router.post("/:id/documents", uploadSingleEmployeeDocument, employeeController.uploadEmployeeDocument);
router.get("/:id/documents/:documentId/download", employeeController.downloadEmployeeDocument);

module.exports = router;
