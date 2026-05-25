const express = require("express");

const designationController = require("../controllers/designationController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");

const router = express.Router();

router.use(protect);

router.get("/", designationController.getDesignations);
router.post("/", authorizeRoles("admin"), designationController.createDesignation);
router.put("/:id", authorizeRoles("admin"), designationController.updateDesignation);
router.delete("/:id", authorizeRoles("admin"), designationController.deleteDesignation);

module.exports = router;
