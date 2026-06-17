const fs = require("fs");
const path = require("path");

const { storageRoot } = require("../middleware/documentUpload");

const manifestPath = path.join(storageRoot, "manifest.json");

const formatBytes = (bytes = 0) => {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / (1024 ** index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
};

const readManifest = async () => {
  try {
    return JSON.parse(await fs.promises.readFile(manifestPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return [];
  }
};

const writeManifest = async (items) => {
  await fs.promises.mkdir(storageRoot, { recursive: true });
  await fs.promises.writeFile(manifestPath, JSON.stringify(items, null, 2));
};

const mapDocument = (item) => ({
  ...item,
  downloadUrl: `/api/employees/${item.employeeId}/documents/${item.id}/download`,
});

const getDocuments = async (employeeId) => {
  const items = await readManifest();
  return items.filter((item) => Number(item.employeeId) === Number(employeeId)).map(mapDocument);
};

const addDocument = async ({ employeeId, file, type = "Employee" }) => {
  if (!file) {
    const error = new Error("Document file is required");
    error.statusCode = 400;
    throw error;
  }

  const items = await readManifest();
  const item = {
    id: `${Date.now()}-${Math.round(Math.random() * 1e9)}`,
    employeeId: Number(employeeId),
    name: file.originalname,
    storedFileName: file.filename,
    mimeType: file.mimetype,
    size: formatBytes(file.size),
    fileSize: file.size,
    type,
    uploadedAt: new Date().toISOString(),
  };
  items.unshift(item);
  await writeManifest(items);
  return mapDocument(item);
};

const getDocumentFile = async ({ employeeId, documentId }) => {
  const items = await readManifest();
  const item = items.find((document) => (
    Number(document.employeeId) === Number(employeeId) && String(document.id) === String(documentId)
  ));

  if (!item) {
    const error = new Error("Document not found");
    error.statusCode = 404;
    throw error;
  }

  const absolutePath = path.resolve(storageRoot, item.storedFileName);
  if (!absolutePath.startsWith(storageRoot) || !fs.existsSync(absolutePath)) {
    const error = new Error("Document file is not available");
    error.statusCode = 404;
    throw error;
  }

  return { item, absolutePath };
};

const deleteDocumentsForEmployee = async (employeeId) => {
  const items = await readManifest();
  const targetItems = items.filter((item) => Number(item.employeeId) === Number(employeeId));
  const remainingItems = items.filter((item) => Number(item.employeeId) !== Number(employeeId));

  await Promise.all(targetItems.map(async (item) => {
    if (!item.storedFileName) return;
    const absolutePath = path.resolve(storageRoot, item.storedFileName);
    if (!absolutePath.startsWith(storageRoot)) return;
    try {
      await fs.promises.unlink(absolutePath);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }));

  await writeManifest(remainingItems);
  return targetItems.length;
};

module.exports = {
  addDocument,
  deleteDocumentsForEmployee,
  getDocumentFile,
  getDocuments,
};
