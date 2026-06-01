const express = require("express");

const policyController = require("../controllers/policyController");
const { protect, authorizeRoles } = require("../middleware/authMiddleware");
const { uploadSinglePolicyDocument } = require("../middleware/policyUpload");

const router = express.Router();
const managePolicies = authorizeRoles("admin", "hr");

router.use(protect);

router.get("/", policyController.getPolicies);
router.get("/:id/download", policyController.downloadPolicy);
router.get("/:id/preview", policyController.previewPolicy);
router.get("/:id", policyController.getPolicyById);
router.post("/", managePolicies, uploadSinglePolicyDocument, policyController.createPolicy);
router.patch("/:id", managePolicies, uploadSinglePolicyDocument, policyController.updatePolicy);
router.patch("/:id/archive", managePolicies, policyController.archivePolicy);
router.delete("/:id", managePolicies, policyController.deletePolicy);

module.exports = router;
