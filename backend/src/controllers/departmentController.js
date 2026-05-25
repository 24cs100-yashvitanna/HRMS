const departmentService = require("../services/departmentService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateOptionalId } = require("../utils/validation");

const parseId = (id) => {
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const validateDepartmentInput = ({ name, headId }, { requireName = false } = {}) => {
  const errors = [];

  if (requireName && (typeof name !== "string" || !name.trim())) {
    errors.push("Department name is required");
  }

  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    errors.push("Department name cannot be empty");
  }

  validateOptionalId(errors, headId, "Department head id must be a positive integer");

  return errors;
};

const getDepartments = async (req, res, next) => {
  try {
    const departments = await departmentService.getDepartments();
    return sendSuccess(res, 200, "Departments fetched successfully", { departments });
  } catch (error) {
    return next(error);
  }
};

const createDepartment = async (req, res, next) => {
  try {
    const errors = validateDepartmentInput(req.body, { requireName: true });

    if (errors.length) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const department = await departmentService.createDepartment(req.body);
    return sendSuccess(res, 201, "Department created successfully", { department });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Department with this name already exists";
    }

    return next(error);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, "Valid department id is required");

    const existing = await departmentService.getDepartmentById(id);
    if (!existing) return sendError(res, 404, "Department not found");

    const errors = validateDepartmentInput(req.body);
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const department = await departmentService.updateDepartment(id, req.body);
    return sendSuccess(res, 200, "Department updated successfully", { department });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Department with this name already exists";
    }

    return next(error);
  }
};

const deleteDepartment = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, "Valid department id is required");

    const existing = await departmentService.getDepartmentById(id);
    if (!existing) return sendError(res, 404, "Department not found");

    await departmentService.deleteDepartment(id);
    return sendSuccess(res, 200, "Department deleted successfully");
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
