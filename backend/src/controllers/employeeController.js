const employeeService = require("../services/employeeService");
const employeeDocumentService = require("../services/employeeDocumentService");
const employeeImportService = require("../services/employeeImportService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateAuthInput, validateCompensationInput, validateEmployeeProfileInput, validateEmployeeUpdateInput } = require("../utils/validation");

const parseEmployeeId = (id) => {
  const employeeId = Number(id);
  return Number.isInteger(employeeId) && employeeId > 0 ? employeeId : null;
};

const PEOPLE_ROLES = new Set(["admin", "hr"]);

const isPeopleRole = (employee) => PEOPLE_ROLES.has(String(employee?.role || "").toLowerCase());

const canAccessEmployee = async (actor, employeeId) => (
  isPeopleRole(actor)
  || Number(actor?.id) === Number(employeeId)
  || employeeService.isInReportingHierarchy({ managerId: actor?.id, employeeId })
);

const sanitizeSelfUpdate = (body) => ({
  name: body.name,
  phone: body.phone,
  avatar: body.avatar,
});

const getEmployees = async (req, res, next) => {
  try {
    const employees = await employeeService.getEmployees();

    return sendSuccess(res, 200, "Employees fetched successfully", { employees });
  } catch (error) {
    return next(error);
  }
};

const getEmployeeById = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);

    if (!employeeId) {
      return sendError(res, 400, "Valid employee id is required");
    }

    if (!(await canAccessEmployee(req.employee, employeeId))) {
      return sendError(res, 403, "You do not have permission to view this employee");
    }

    const employee = await employeeService.getEmployeeById(employeeId);

    if (!employee) {
      return sendError(res, 404, "Employee not found");
    }

    return sendSuccess(res, 200, "Employee fetched successfully", { employee });
  } catch (error) {
    return next(error);
  }
};

const createEmployee = async (req, res, next) => {
  try {
    console.log(req.body);

    const { name, email, role, department, phone, designation, avatar, joiningDate, lastWorkingDate, exitDate, exitReason, status, departmentId, designationId, reportingManagerId, salary, salaryEffectiveFrom } = req.body;
    const errors = [
      ...validateAuthInput({ name, email, password: "generated-password" }, { requireName: true }),
      ...validateEmployeeProfileInput({ department, phone, designation, avatar, joiningDate, lastWorkingDate, exitDate, exitReason, status }),
      ...validateCompensationInput({ salary, salaryEffectiveFrom }, { requireSalary: true }),
    ];

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const employee = await employeeService.createEmployee({
      name,
      email,
      role,
      department,
      departmentId,
      phone,
      designation,
      designationId,
      avatar,
      joiningDate,
      lastWorkingDate,
      exitDate,
      exitReason,
      status,
      reportingManagerId,
      salary,
      salaryEffectiveFrom,
    });

    return sendSuccess(res, 201, "Employee created successfully", { employee });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Employee with this email already exists";
    }

    return next(error);
  }
};

const updateEmployee = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);

    if (!employeeId) {
      return sendError(res, 400, "Valid employee id is required");
    }

    if (!(await canAccessEmployee(req.employee, employeeId))) {
      return sendError(res, 403, "You do not have permission to update this employee");
    }

    const existingEmployee = await employeeService.getEmployeeById(employeeId);

    if (!existingEmployee) {
      return sendError(res, 404, "Employee not found");
    }

    const updateBody = isPeopleRole(req.employee) ? req.body : sanitizeSelfUpdate(req.body);
    const errors = [
      ...validateEmployeeUpdateInput(updateBody),
      ...validateEmployeeProfileInput(updateBody),
      ...validateCompensationInput(updateBody),
    ];

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const employee = await employeeService.updateEmployee(employeeId, updateBody);

    return sendSuccess(res, 200, "Employee updated successfully", { employee });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Employee with this email already exists";
    }

    return next(error);
  }
};

const forceDeleteEmployee = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);

    if (!employeeId) {
      return sendError(res, 400, "Valid employee id is required");
    }

    const deleted = await employeeService.forceDeleteEmployee(employeeId);

    if (!deleted) {
      return sendError(res, 404, "Employee not found");
    }

    await employeeDocumentService.deleteDocumentsForEmployee(employeeId);

    return sendSuccess(res, 200, "Employee permanently deleted successfully");
  } catch (error) {
    return next(error);
  }
};

const downloadImportTemplate = async (req, res, next) => {
  try {
    const file = await employeeImportService.buildTemplateWorkbook({ format: req.query.format });
    res.setHeader("Content-Type", file.contentType);
    res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
    return res.send(file.buffer);
  } catch (error) {
    return next(error);
  }
};

const importEmployees = async (req, res, next) => {
  try {
    const result = await employeeImportService.importEmployees({ file: req.file });
    const statusCode = result.errors.length
      ? (result.created.length ? 207 : 422)
      : 201;
    const message = result.errors.length
      ? (result.created.length ? "Employee import partially completed" : "Employee import validation failed")
      : "Employees imported successfully";
    return sendSuccess(res, statusCode, message, result);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const getEmployeeDocuments = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);
    if (!employeeId) return sendError(res, 400, "Valid employee id is required");
    if (!(await canAccessEmployee(req.employee, employeeId))) {
      return sendError(res, 403, "You do not have permission to view employee documents");
    }

    const documents = await employeeDocumentService.getDocuments(employeeId);
    return sendSuccess(res, 200, "Employee documents fetched successfully", { documents });
  } catch (error) {
    return next(error);
  }
};

const uploadEmployeeDocument = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);
    if (!employeeId) return sendError(res, 400, "Valid employee id is required");
    if (!(await canAccessEmployee(req.employee, employeeId))) {
      return sendError(res, 403, "You do not have permission to upload employee documents");
    }

    const document = await employeeDocumentService.addDocument({
      employeeId,
      file: req.file,
      type: req.body?.type || "Employee",
    });
    return sendSuccess(res, 201, "Employee document uploaded successfully", { document });
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

const downloadEmployeeDocument = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);
    if (!employeeId) return sendError(res, 400, "Valid employee id is required");
    if (!(await canAccessEmployee(req.employee, employeeId))) {
      return sendError(res, 403, "You do not have permission to download employee documents");
    }

    const { item, absolutePath } = await employeeDocumentService.getDocumentFile({
      employeeId,
      documentId: req.params.documentId,
    });
    res.setHeader("Content-Type", item.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${item.name.replace(/"/g, "")}"`);
    return res.sendFile(absolutePath);
  } catch (error) {
    if (error.statusCode) return sendError(res, error.statusCode, error.message);
    return next(error);
  }
};

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  downloadImportTemplate,
  forceDeleteEmployee,
  updateEmployee,
  importEmployees,
  getEmployeeDocuments,
  uploadEmployeeDocument,
  downloadEmployeeDocument,
};
