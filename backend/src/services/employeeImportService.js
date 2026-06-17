const ExcelJS = require("exceljs");

const prisma = require("../database/prisma");
const employeeService = require("./employeeService");

const ALLOWED_ROLES = new Set(["admin", "hr", "employee"]);
const TEMPLATE_COLUMNS = [
  "firstName",
  "lastName",
  "name",
  "email",
  "phone",
  "departmentId",
  "department",
  "designationId",
  "designation",
  "role",
  "employmentType",
  "location",
  "joiningDate",
  "lastWorkingDate",
  "exitDate",
  "exitReason",
  "status",
  "avatar",
  "reportingManagerId",
  "reportingManagerEmail",
  "salary",
];

const TEMPLATE_EXAMPLE = {
  firstName: "Neha",
  lastName: "Kapoor",
  name: "",
  email: "neha.kapoor@company.com",
  phone: "+91 98765 43210",
  departmentId: "",
  department: "Technology",
  designationId: "",
  designation: "Software Engineer",
  role: "employee",
  employmentType: "Full-time",
  location: "Ahmedabad, IN",
  joiningDate: "2026-06-11",
  lastWorkingDate: "",
  exitDate: "",
  exitReason: "",
  status: "Active",
  avatar: "",
  reportingManagerId: "",
  reportingManagerEmail: "manager@futurrizon.co",
  salary: "850000",
};

const TEMPLATE_INSTRUCTIONS = [
  "Employees imported from this template receive an account setup invite email.",
  "Do not include passwords in the import file. Passwords are created by the employee from the invite link.",
  "Required fields: name or firstName/lastName, email, phone, department or departmentId, designation or designationId, role, employmentType, location, joiningDate, salary.",
  "Allowed role values: admin, hr, employee.",
  "Reporting manager is optional. If provided, use reportingManagerId or reportingManagerEmail for an existing employee or another valid row in this import.",
];

const normalizeHeader = (value) => String(value || "").trim();
const normalizeEmail = (value) => String(value || "").trim().toLowerCase();
const normalizeString = (value) => {
  if (value === undefined || value === null) return "";
  return String(value).trim();
};
const optionalNumber = (value) => {
  const normalized = normalizeString(value);
  if (!normalized) return null;
  const number = Number(normalized);
  return Number.isInteger(number) && number > 0 ? number : null;
};

const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(value));

const makeError = (row, field, message) => ({ row, field, message });

const errorKey = ({ row, field, message }) => `${row}:${field}:${message}`;

const addError = (errors, seenErrors, row, field, message) => {
  const error = makeError(row, field, message);
  const key = errorKey(error);
  if (seenErrors.has(key)) return;
  seenErrors.add(key);
  errors.push(error);
};

const rowsWithErrors = (errors) => new Set(errors.map((error) => error.row));

const csvEscape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const parseCsv = (content) => {
  const rows = [];
  let field = "";
  let row = [];
  let inQuotes = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    const next = content[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      field += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => normalizeString(value))) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some((value) => normalizeString(value))) rows.push(row);
  if (!rows.length) return [];

  const headers = rows[0].map(normalizeHeader);
  return rows.slice(1).map((values) => (
    headers.reduce((record, header, index) => {
      record[header] = normalizeString(values[index]);
      return record;
    }, {})
  ));
};

const cellToString = (cell) => {
  const value = cell?.value;
  if (value === undefined || value === null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if (value.text) return normalizeString(value.text);
    if (value.result !== undefined) return normalizeString(value.result);
    if (Array.isArray(value.richText)) return value.richText.map((item) => item.text || "").join("");
  }
  return normalizeString(value);
};

const parseXlsx = async (buffer) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];

  const headerRow = worksheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = normalizeHeader(cellToString(cell));
  });

  const rows = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const record = {};
    let hasValue = false;
    headers.forEach((header, index) => {
      if (!header) return;
      const value = cellToString(row.getCell(index));
      if (value) hasValue = true;
      record[header] = value;
    });
    if (hasValue) rows.push(record);
  });
  return rows;
};

const parseWorkbookRows = async (file) => {
  if (!file?.buffer) {
    const error = new Error("Employee import file is required");
    error.statusCode = 400;
    throw error;
  }

  const name = String(file.originalname || "").toLowerCase();
  if (name.endsWith(".csv") || String(file.mimetype || "").includes("csv")) {
    return parseCsv(file.buffer.toString("utf8"));
  }

  return parseXlsx(file.buffer);
};

const getName = (row) => {
  const explicit = normalizeString(row.name);
  if (explicit) return explicit;
  return [row.firstName, row.lastName].map(normalizeString).filter(Boolean).join(" ").trim();
};

const loadReferences = async () => {
  const [departments, designations, employees] = await Promise.all([
    prisma.department.findMany({ select: { id: true, name: true } }),
    prisma.designation.findMany({ select: { id: true, name: true, departmentId: true } }),
    prisma.employee.findMany({ select: { id: true, email: true } }),
  ]);

  return {
    departmentById: new Map(departments.map((department) => [department.id, department])),
    departmentByName: new Map(departments.map((department) => [department.name.toLowerCase(), department])),
    designationById: new Map(designations.map((designation) => [designation.id, designation])),
    designationByName: new Map(designations.map((designation) => [designation.name.toLowerCase(), designation])),
    employeeById: new Map(employees.map((employee) => [employee.id, employee])),
    employeeByEmail: new Map(employees.map((employee) => [employee.email.toLowerCase(), employee])),
  };
};

const resolveDepartment = ({ row, rowNumber, refs, errors }) => {
  const departmentId = optionalNumber(row.departmentId);
  const departmentName = normalizeString(row.department);

  if (departmentId) {
    const department = refs.departmentById.get(departmentId);
    if (!department) errors.push(makeError(rowNumber, "departmentId", "Department id was not found"));
    return department || null;
  }

  if (departmentName) {
    const department = refs.departmentByName.get(departmentName.toLowerCase());
    if (!department) errors.push(makeError(rowNumber, "department", "Department name was not found"));
    return department || null;
  }

  errors.push(makeError(rowNumber, "department", "Department is required"));
  return null;
};

const resolveDesignation = ({ row, rowNumber, refs, errors }) => {
  const designationId = optionalNumber(row.designationId);
  const designationName = normalizeString(row.designation);

  if (designationId) {
    const designation = refs.designationById.get(designationId);
    if (!designation) errors.push(makeError(rowNumber, "designationId", "Designation id was not found"));
    return designation || null;
  }

  if (designationName) {
    const designation = refs.designationByName.get(designationName.toLowerCase());
    if (!designation) errors.push(makeError(rowNumber, "designation", "Designation name was not found"));
    return designation || null;
  }

  errors.push(makeError(rowNumber, "designation", "Designation is required"));
  return null;
};

const validateRows = async (rows) => {
  const refs = await loadReferences();
  const existingEmails = new Set(refs.employeeByEmail.keys());
  const importEmails = new Map();
  const prepared = [];
  const errors = [];
  const seenErrors = new Set();

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const email = normalizeEmail(row.email);
    const name = getName(row);
    const role = normalizeString(row.role || "employee").toLowerCase();
    const phone = normalizeString(row.phone);
    const joiningDate = normalizeString(row.joiningDate);
    const lastWorkingDate = normalizeString(row.lastWorkingDate);
    const exitDate = normalizeString(row.exitDate);
    const exitReason = normalizeString(row.exitReason);
    const employmentType = normalizeString(row.employmentType);
    const location = normalizeString(row.location);
    const salary = normalizeString(row.salary);
    const password = normalizeString(row.password);

    if (!name) addError(errors, seenErrors, rowNumber, "name", "Name or firstName/lastName is required");
    if (!isValidEmail(email)) addError(errors, seenErrors, rowNumber, "email", "Valid email is required");
    if (email && existingEmails.has(email)) addError(errors, seenErrors, rowNumber, "email", "Employee email already exists");
    if (email && importEmails.has(email)) addError(errors, seenErrors, rowNumber, "email", `Duplicate email in import; first seen on row ${importEmails.get(email)}`);
    if (email && !importEmails.has(email)) importEmails.set(email, rowNumber);
    if (password) addError(errors, seenErrors, rowNumber, "password", "Password import is not supported. Employees receive an invite email to create their password.");
    if (!ALLOWED_ROLES.has(role)) addError(errors, seenErrors, rowNumber, "role", "Role must be admin, hr, or employee");
    if (!phone || phone.length < 7) addError(errors, seenErrors, rowNumber, "phone", "Phone must be at least 7 characters");
    if (!employmentType) addError(errors, seenErrors, rowNumber, "employmentType", "Employment type is required");
    if (!location) addError(errors, seenErrors, rowNumber, "location", "Location is required");
    if (!salary || Number.isNaN(Number(salary)) || Number(salary) <= 0) addError(errors, seenErrors, rowNumber, "salary", "Salary is required and must be a positive number");
    if (!joiningDate) addError(errors, seenErrors, rowNumber, "joiningDate", "Joining date is required");
    if (joiningDate && Number.isNaN(new Date(joiningDate).getTime())) addError(errors, seenErrors, rowNumber, "joiningDate", "Joining date must be valid");
    if (lastWorkingDate && Number.isNaN(new Date(lastWorkingDate).getTime())) addError(errors, seenErrors, rowNumber, "lastWorkingDate", "Last working date must be valid");
    if (exitDate && Number.isNaN(new Date(exitDate).getTime())) addError(errors, seenErrors, rowNumber, "exitDate", "Exit date must be valid");

    const department = resolveDepartment({ row, rowNumber, refs, errors });
    const designation = resolveDesignation({ row, rowNumber, refs, errors });
    if (department && designation?.departmentId && designation.departmentId !== department.id) {
      addError(errors, seenErrors, rowNumber, "designation", "Designation does not belong to the selected department");
    }

    prepared.push({
      rowNumber,
      email,
      name,
      role,
      phone,
      department,
      designation,
      avatar: normalizeString(row.avatar) || undefined,
      joiningDate: joiningDate || undefined,
      lastWorkingDate: lastWorkingDate || undefined,
      exitDate: exitDate || undefined,
      exitReason: exitReason || undefined,
      status: normalizeString(row.status) || "Active",
      reportingManagerId: optionalNumber(row.reportingManagerId),
      reportingManagerEmail: normalizeEmail(row.reportingManagerEmail),
      employmentType,
      location,
      salary,
    });
  });

  let changed = true;
  while (changed) {
    changed = false;
    const invalidRows = rowsWithErrors(errors);

    prepared.forEach((item) => {
      const before = errors.length;
      if (item.reportingManagerId && !refs.employeeById.has(item.reportingManagerId)) {
        addError(errors, seenErrors, item.rowNumber, "reportingManagerId", "Reporting manager id was not found");
      }
      if (item.reportingManagerEmail === item.email) {
        addError(errors, seenErrors, item.rowNumber, "reportingManagerEmail", "Employee cannot report to themselves");
      } else if (item.reportingManagerEmail && !refs.employeeByEmail.has(item.reportingManagerEmail)) {
        const managerRow = importEmails.get(item.reportingManagerEmail);
        if (!managerRow) {
          addError(errors, seenErrors, item.rowNumber, "reportingManagerEmail", "Reporting manager email was not found in existing employees or this import");
        } else if (invalidRows.has(managerRow)) {
          addError(errors, seenErrors, item.rowNumber, "reportingManagerEmail", "Reporting manager email row has validation errors");
        }
      }
      if (errors.length > before) changed = true;
    });
  }

  return { refs, prepared, errors };
};

const buildTemplateWorkbook = async ({ format = "xlsx" } = {}) => {
  if (String(format).toLowerCase() === "csv") {
    const csv = [
      TEMPLATE_COLUMNS.map(csvEscape).join(","),
      TEMPLATE_COLUMNS.map((column) => csvEscape(TEMPLATE_EXAMPLE[column])).join(","),
    ].join("\n");
    return {
      buffer: Buffer.from(csv, "utf8"),
      contentType: "text/csv; charset=utf-8",
      filename: "employee-import-template.csv",
    };
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Employees");
  worksheet.columns = TEMPLATE_COLUMNS.map((column) => ({ header: column, key: column, width: Math.max(16, column.length + 2) }));
  worksheet.addRow(TEMPLATE_EXAMPLE);
  const instructions = workbook.addWorksheet("Instructions");
  instructions.getColumn(1).width = 120;
  TEMPLATE_INSTRUCTIONS.forEach((line, index) => {
    instructions.getCell(index + 1, 1).value = line;
  });

  return {
    buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    filename: "employee-import-template.xlsx",
  };
};

const importEmployees = async ({ file }) => {
  const rows = (await parseWorkbookRows(file)).filter((row) => Object.values(row).some((value) => normalizeString(value)));
  if (!rows.length) {
    const error = new Error("Import file does not contain employee rows");
    error.statusCode = 400;
    throw error;
  }

  const { refs, prepared, errors } = await validateRows(rows);
  const seenErrors = new Set(errors.map(errorKey));
  const invalidRows = rowsWithErrors(errors);
  const validRows = prepared.filter((item) => !invalidRows.has(item.rowNumber));

  const createdByEmail = new Map();
  const created = [];

  for (const item of validRows) {
    try {
      const employee = await employeeService.createEmployee({
        name: item.name,
        email: item.email,
        role: item.role,
        phone: item.phone,
        department: item.department?.name,
        departmentId: item.department?.id,
        designation: item.designation?.name,
        designationId: item.designation?.id,
        avatar: item.avatar,
        joiningDate: item.joiningDate,
        lastWorkingDate: item.lastWorkingDate,
        exitDate: item.exitDate,
        exitReason: item.exitReason,
        status: item.status,
        salary: item.salary,
        salaryEffectiveFrom: item.joiningDate,
      });
      createdByEmail.set(item.email, employee);
      created.push(employee);
    } catch (error) {
      const message = error.code === "P2002"
        ? "Employee email already exists"
        : error.message || "Employee could not be imported";
      addError(errors, seenErrors, item.rowNumber, "row", message);
    }
  }

  const managerUpdates = [];
  for (const item of validRows) {
    const createdEmployee = createdByEmail.get(item.email);
    if (!createdEmployee) continue;

    if (item.reportingManagerEmail && !refs.employeeByEmail.has(item.reportingManagerEmail) && !createdByEmail.has(item.reportingManagerEmail)) {
      addError(errors, seenErrors, item.rowNumber, "reportingManagerEmail", "Reporting manager email was not imported successfully");
      continue;
    }

    const managerId = item.reportingManagerId
      || refs.employeeByEmail.get(item.reportingManagerEmail)?.id
      || createdByEmail.get(item.reportingManagerEmail)?.id
      || null;

    if (managerId) {
      try {
        const updated = await employeeService.updateEmployee(createdEmployee.id, { reportingManagerId: managerId });
        createdByEmail.set(item.email, updated);
        managerUpdates.push(updated);
      } catch (error) {
        addError(errors, seenErrors, item.rowNumber, "reportingManagerId", error.message || "Reporting manager could not be linked");
      }
    }
  }

  const failedRows = rowsWithErrors(errors);

  return {
    created: created.map((employee) => createdByEmail.get(employee.email) || employee),
    errors,
    summary: {
      totalRows: rows.length,
      created: created.length,
      skipped: Math.max(0, rows.length - created.length),
      failed: failedRows.size,
      managerLinks: managerUpdates.length,
      errors: errors.length,
    },
  };
};

module.exports = {
  TEMPLATE_COLUMNS,
  buildTemplateWorkbook,
  importEmployees,
};
