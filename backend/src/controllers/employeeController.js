const employeeService = require("../services/employeeService");

const parseEmployeeId = (id) => {
  const employeeId = Number(id);
  return Number.isInteger(employeeId) && employeeId > 0 ? employeeId : null;
};

const getEmployees = async (req, res, next) => {
  try {
    const employees = await employeeService.getEmployees();

    return res.status(200).json({
      success: true,
      message: "Employees fetched successfully",
      data: { employees },
    });
  } catch (error) {
    return next(error);
  }
};

const getEmployeeById = async (req, res, next) => {
  try {
    const employeeId = parseEmployeeId(req.params.id);

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "Valid employee id is required",
      });
    }

    const employee = await employeeService.getEmployeeById(employeeId);

    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Employee fetched successfully",
      data: { employee },
    });
  } catch (error) {
    return next(error);
  }
};

const createEmployee = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const employee = await employeeService.createEmployee({ name, email, password, role });

    return res.status(201).json({
      success: true,
      message: "Employee created successfully",
      data: { employee },
    });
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
      return res.status(400).json({
        success: false,
        message: "Valid employee id is required",
      });
    }

    const existingEmployee = await employeeService.getEmployeeById(employeeId);

    if (!existingEmployee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    if (req.body.password !== undefined && req.body.password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    const employee = await employeeService.updateEmployee(employeeId, req.body);

    return res.status(200).json({
      success: true,
      message: "Employee updated successfully",
      data: { employee },
    });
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
