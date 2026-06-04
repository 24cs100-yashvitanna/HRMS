const express = require("express");

const lifecycleController = require("../controllers/lifecycleController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", lifecycleController.getLifecycle);
router.get("/templates", lifecycleController.getTemplates);
router.post("/templates", lifecycleController.createTemplate);
router.patch("/templates/:id", lifecycleController.updateTemplate);
router.post("/templates/:id/tasks", lifecycleController.addTemplateTask);
router.post("/processes", lifecycleController.assignProcess);
router.patch("/tasks/:id", lifecycleController.updateTask);

module.exports = router;
