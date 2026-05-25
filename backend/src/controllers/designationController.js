const designationService = require("../services/designationService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateOptionalId } = require("../utils/validation");

const parseId = (id) => {
  const parsed = Number(id);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const validateDesignationInput = ({ name, departmentId, isManager }, { requireName = false } = {}) => {
  const errors = [];

  if (requireName && (typeof name !== "string" || !name.trim())) {
    errors.push("Designation name is required");
  }

  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    errors.push("Designation name cannot be empty");
  }

  if (isManager !== undefined && typeof isManager !== "boolean") {
    errors.push("Manager flag must be a boolean");
  }

  validateOptionalId(errors, departmentId, "Department id must be a positive integer");

  return errors;
};

const getDesignations = async (req, res, next) => {
  try {
    const errors = [];
    validateOptionalId(errors, req.query.departmentId, "Department id must be a positive integer");
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const designations = await designationService.getDesignations({
      departmentId: req.query.departmentId,
    });
    return sendSuccess(res, 200, "Designations fetched successfully", { designations });
  } catch (error) {
    return next(error);
  }
};

const createDesignation = async (req, res, next) => {
  try {
    const errors = validateDesignationInput(req.body, { requireName: true });
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const designation = await designationService.createDesignation(req.body);
    return sendSuccess(res, 201, "Designation created successfully", { designation });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Designation already exists for this department";
    }

    return next(error);
  }
};

const updateDesignation = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, "Valid designation id is required");

    const existing = await designationService.getDesignationById(id);
    if (!existing) return sendError(res, 404, "Designation not found");

    const errors = validateDesignationInput(req.body);
    if (errors.length) return sendError(res, 400, "Validation failed", errors);

    const designation = await designationService.updateDesignation(id, req.body);
    return sendSuccess(res, 200, "Designation updated successfully", { designation });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Designation already exists for this department";
    }

    return next(error);
  }
};

const deleteDesignation = async (req, res, next) => {
  try {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, "Valid designation id is required");

    const existing = await designationService.getDesignationById(id);
    if (!existing) return sendError(res, 404, "Designation not found");

    await designationService.deleteDesignation(id);
    return sendSuccess(res, 200, "Designation deleted successfully");
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getDesignations,
  createDesignation,
  updateDesignation,
  deleteDesignation,
};
