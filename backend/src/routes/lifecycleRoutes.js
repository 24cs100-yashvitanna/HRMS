const express = require("express");

const lifecycleController = require("../controllers/lifecycleController");
const { protect } = require("../middleware/authMiddleware");
const { uploadSingleEmployeeDocument } = require("../middleware/documentUpload");

const router = express.Router();

router.use(protect);

router.get("/", lifecycleController.getLifecycle);
router.get("/default-checklist", lifecycleController.getDefaultChecklist);
router.post("/default-checklist/items", lifecycleController.addDefaultChecklistItem);
router.patch("/default-checklist/items/:id", lifecycleController.updateDefaultChecklistItem);
router.delete("/default-checklist/items/:id", lifecycleController.deleteDefaultChecklistItem);
router.post("/processes", lifecycleController.assignProcess);
router.patch("/tasks/:id", lifecycleController.updateTask);
router.post("/tasks/:id/document", uploadSingleEmployeeDocument, lifecycleController.uploadTaskDocument);
router.get("/tasks/:id/document/download", lifecycleController.downloadTaskDocument);

module.exports = router;
