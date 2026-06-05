const express = require("express");

const lifecycleController = require("../controllers/lifecycleController");
const { protect } = require("../middleware/authMiddleware");
const { uploadSingleEmployeeDocument } = require("../middleware/documentUpload");

const router = express.Router();

router.use(protect);

router.get("/", lifecycleController.getLifecycle);
router.get("/templates", lifecycleController.getTemplates);
router.post("/templates", lifecycleController.createTemplate);
router.patch("/templates/:id", lifecycleController.updateTemplate);
router.post("/templates/:id/tasks", lifecycleController.addTemplateTask);
router.post("/processes", lifecycleController.assignProcess);
router.patch("/tasks/:id", lifecycleController.updateTask);
router.post("/tasks/:id/document", uploadSingleEmployeeDocument, lifecycleController.uploadTaskDocument);
router.get("/tasks/:id/document/download", lifecycleController.downloadTaskDocument);

module.exports = router;
