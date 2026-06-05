const multer = require("multer");

const uploadEmployeeImport = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    const allowed = new Set([
      "text/csv",
      "application/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ]);
    const name = String(file.originalname || "").toLowerCase();
    if (allowed.has(file.mimetype) || name.endsWith(".csv") || name.endsWith(".xlsx")) {
      callback(null, true);
      return;
    }
    callback(new Error("Employee import file must be a CSV or XLSX document"));
  },
});

module.exports = {
  uploadSingleEmployeeImport: uploadEmployeeImport.single("file"),
};
