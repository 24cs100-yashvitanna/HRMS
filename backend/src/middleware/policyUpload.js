const fs = require("fs");
const path = require("path");

const multer = require("multer");

const env = require("../config/env");

const storageRoot = env.policyStorageRoot
  ? path.resolve(env.policyStorageRoot)
  : path.resolve(__dirname, "../../storage/policies");

fs.mkdirSync(storageRoot, { recursive: true });

const allowedMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

const allowedExtensions = new Set([".pdf", ".doc", ".docx", ".txt"]);

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, storageRoot),
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    callback(null, `${unique}${extension}`);
  },
});

const fileFilter = (req, file, callback) => {
  const extension = path.extname(file.originalname).toLowerCase();

  if (allowedMimeTypes.has(file.mimetype) || allowedExtensions.has(extension)) {
    callback(null, true);
    return;
  }

  const error = new Error("Only PDF, DOC, DOCX, and TXT policy files are supported");
  error.statusCode = 400;
  callback(error);
};

const uploadPolicyDocument = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

const uploadSinglePolicyDocument = (req, res, next) => {
  uploadPolicyDocument.single("file")(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    error.statusCode = error.statusCode || 400;
    next(error);
  });
};

module.exports = {
  uploadPolicyDocument,
  uploadSinglePolicyDocument,
  storageRoot,
};
