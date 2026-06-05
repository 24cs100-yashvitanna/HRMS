const fs = require("fs");
const path = require("path");

const multer = require("multer");

const storageRoot = path.resolve(__dirname, "../../storage/employee-documents");

fs.mkdirSync(storageRoot, { recursive: true });

const allowedExtensions = new Set([".pdf", ".doc", ".docx", ".txt", ".png", ".jpg", ".jpeg"]);

const storage = multer.diskStorage({
  destination: (req, file, callback) => callback(null, storageRoot),
  filename: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    callback(null, `${unique}${extension}`);
  },
});

const uploadEmployeeDocument = multer({
  storage,
  fileFilter: (req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.has(extension)) return callback(null, true);
    const error = new Error("Only PDF, DOC, DOCX, TXT, PNG, JPG, and JPEG files are supported");
    error.statusCode = 400;
    return callback(error);
  },
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

const uploadSingleEmployeeDocument = (req, res, next) => {
  uploadEmployeeDocument.single("file")(req, res, (error) => {
    if (!error) return next();
    error.statusCode = error.statusCode || 400;
    return next(error);
  });
};

module.exports = {
  storageRoot,
  uploadSingleEmployeeDocument,
};
