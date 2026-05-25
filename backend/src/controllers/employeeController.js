const employeeService = require("../services/employeeService");
const { sendError, sendSuccess } = require("../utils/apiResponse");
const { validateAuthInput, validateEmployeeProfileInput, validateEmployeeUpdateInput } = require("../utils/validation");

const parseEmployeeId = (id) => {
  const employeeId = Number(id);
  return Number.isInteger(employeeId) && employeeId > 0 ? employeeId : null;
};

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
    const { name, email, password, role, department, phone, designation, avatar, joiningDate, status, departmentId, designationId, reportingManagerId } = req.body;
    const errors = [
      ...validateAuthInput({ name, email, password }, { requireName: true }),
      ...validateEmployeeProfileInput({ department, phone, designation, avatar, joiningDate, status }),
    ];

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const employee = await employeeService.createEmployee({
      name,
      email,
      password,
      role,
      department,
      departmentId,
      phone,
      designation,
      designationId,
      avatar,
      joiningDate,
      status,
      reportingManagerId,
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

    const existingEmployee = await employeeService.getEmployeeById(employeeId);

    if (!existingEmployee) {
      return sendError(res, 404, "Employee not found");
    }

    const errors = [
      ...validateEmployeeUpdateInput(req.body),
      ...validateEmployeeProfileInput(req.body),
    ];

    if (errors.length > 0) {
      return sendError(res, 400, "Validation failed", errors);
    }

    const employee = await employeeService.updateEmployee(employeeId, req.body);

    return sendSuccess(res, 200, "Employee updated successfully", { employee });
  } catch (error) {
    if (error.code === "P2002") {
      error.statusCode = 409;
      error.message = "Employee with this email already exists";
    }

    return next(error);
  }
};

module.exports = {
  getEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
};
