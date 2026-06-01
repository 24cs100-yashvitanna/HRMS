const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const prisma = require("../database/prisma");
const { storageRoot } = require("../middleware/policyUpload");

const CATEGORIES = new Set(["HR", "Operations", "IT", "Finance", "Legal", "Benefits", "Company"]);

const includeUpdater = {
  select: {
    id: true,
    name: true,
  },
};

const mapPolicy = (policy) => ({
  id: policy.id,
  title: policy.title,
  category: policy.category,
  version: policy.version,
  size: policy.size,
  mandatory: policy.mandatory,
  status: policy.status,
  isActive: policy.isActive,
  originalFileName: policy.originalFileName,
  mimeType: policy.mimeType,
  fileSize: policy.fileSize,
  hasFile: Boolean(policy.storagePath),
  updatedById: policy.updatedById,
  updatedBy: policy.updatedBy?.name || "People Ops",
  updatedAt: policy.updatedAt.toISOString(),
  createdAt: policy.createdAt.toISOString(),
  downloadUrl: `/api/policies/${policy.id}/download`,
  previewUrl: `/api/policies/${policy.id}/preview`,
});

const validatePolicy = ({ title, category, version, size, mandatory }) => {
  const errors = [];

  if (typeof title !== "string" || !title.trim()) errors.push("Policy title is required");
  if (category !== undefined && !CATEGORIES.has(category)) errors.push("Policy category is invalid");
  if (version !== undefined && (typeof version !== "string" || !version.trim())) errors.push("Policy version cannot be empty");
  if (size !== undefined && (typeof size !== "string" || !size.trim())) errors.push("Policy size cannot be empty");
  if (
    mandatory !== undefined
    && typeof mandatory !== "boolean"
    && !["true", "false", "yes", "no"].includes(String(mandatory).toLowerCase())
  ) {
    errors.push("Mandatory flag must be a boolean");
  }

  return errors;
};

const formatBytes = (bytes = 0) => {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const toBoolean = (value) => value === true || value === "true" || value === "yes";

const getFileChecksum = (filePath) => {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
};

const removeStoredFile = async (storagePath) => {
  if (!storagePath) return;

  const absolutePath = path.resolve(storageRoot, storagePath);
  if (!absolutePath.startsWith(storageRoot)) return;

  await fs.promises.unlink(absolutePath).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
};

const getPolicyFilePath = (policy) => {
  if (!policy.storagePath) {
    const error = new Error("Policy file is not available");
    error.statusCode = 404;
    throw error;
  }

  const absolutePath = path.resolve(storageRoot, policy.storagePath);
  if (!absolutePath.startsWith(storageRoot) || !fs.existsSync(absolutePath)) {
    const error = new Error("Policy file is not available");
    error.statusCode = 404;
    throw error;
  }

  return absolutePath;
};

const getPolicies = async () => {
  const policies = await prisma.policyDocument.findMany({
    where: { isActive: true, status: "Active" },
    include: { updatedBy: includeUpdater },
    orderBy: [{ mandatory: "desc" }, { updatedAt: "desc" }, { id: "desc" }],
  });

  return policies.map(mapPolicy);
};

const getPolicyRecordById = async (id) => {
  const policyId = Number(id);
  if (!Number.isInteger(policyId) || policyId <= 0) {
    const error = new Error("Valid policy id is required");
    error.statusCode = 400;
    throw error;
  }

  const policy = await prisma.policyDocument.findFirst({
    where: {
      id: policyId,
      isActive: true,
    },
    include: { updatedBy: includeUpdater },
  });

  if (!policy) {
    const error = new Error("Policy not found");
    error.statusCode = 404;
    throw error;
  }

  return policy;
};

const getPolicyById = async (id) => {
  return mapPolicy(await getPolicyRecordById(id));
};

const buildPolicyDownload = (policy) => {
  const required = policy.mandatory ? "Yes" : "No";

  return [
    policy.title,
    "",
    `Category: ${policy.category}`,
    `Version: ${policy.version}`,
    `Mandatory: ${required}`,
    `Updated: ${new Date(policy.updatedAt).toLocaleDateString("en-GB")}`,
    `Updated by: ${policy.updatedBy}`,
    "",
    "Document note:",
    "This HRMS MVP stores policy metadata in PostgreSQL. Full policy file storage and PDF rendering are intentionally not part of this lightweight foundation.",
  ].join("\n");
};

const createPolicy = async ({ actor, file, title, category = "HR", version = "v1.0", mandatory = false }) => {
  if (!file) {
    const error = new Error("Policy document file is required");
    error.statusCode = 400;
    throw error;
  }

  const storagePath = path.basename(file.filename);
  const policy = await prisma.policyDocument.create({
    data: {
      title: title.trim(),
      category,
      version: version.trim(),
      size: formatBytes(file.size),
      mandatory: toBoolean(mandatory),
      status: "Active",
      originalFileName: file.originalname,
      storedFileName: file.filename,
      mimeType: file.mimetype,
      fileSize: file.size,
      storagePath,
      checksum: getFileChecksum(file.path),
      updatedById: actor.id,
    },
    include: { updatedBy: includeUpdater },
  });

  return mapPolicy(policy);
};

const updatePolicy = async ({ actor, id, file, title, category, version, mandatory }) => {
  const existing = await getPolicyRecordById(id);
  const data = {
    updatedById: actor.id,
  };

  if (title !== undefined) data.title = title.trim();
  if (category !== undefined) data.category = category;
  if (version !== undefined) data.version = version.trim();
  if (mandatory !== undefined) data.mandatory = toBoolean(mandatory);

  if (file) {
    data.size = formatBytes(file.size);
    data.originalFileName = file.originalname;
    data.storedFileName = file.filename;
    data.mimeType = file.mimetype;
    data.fileSize = file.size;
    data.storagePath = path.basename(file.filename);
    data.checksum = getFileChecksum(file.path);
  }

  const policy = await prisma.policyDocument.update({
    where: { id: existing.id },
    data,
    include: { updatedBy: includeUpdater },
  });

  if (file) await removeStoredFile(existing.storagePath);

  return mapPolicy(policy);
};

const archivePolicy = async (id) => {
  const policy = await getPolicyRecordById(id);

  const archived = await prisma.policyDocument.update({
    where: { id: policy.id },
    data: {
      status: "Archived",
      isActive: false,
    },
    include: { updatedBy: includeUpdater },
  });

  return mapPolicy(archived);
};

const deletePolicy = async (id) => {
  const policy = await getPolicyRecordById(id);

  await prisma.policyDocument.delete({
    where: { id: policy.id },
  });
  await removeStoredFile(policy.storagePath);

  return mapPolicy(policy);
};

module.exports = {
  validatePolicy,
  getPolicies,
  getPolicyById,
  getPolicyRecordById,
  getPolicyFilePath,
  buildPolicyDownload,
  createPolicy,
  updatePolicy,
  archivePolicy,
  deletePolicy,
};
