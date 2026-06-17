const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

const isValidEmail = (email) => {
  if (!isNonEmptyString(email)) {
    return false;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

const validateOptionalString = (errors, value, message) => {
  if (value !== undefined && value !== null && typeof value !== "string") {
    errors.push(message);
  }
};

const validateOptionalDate = (errors, value, message) => {
  if (value !== undefined && value !== null && Number.isNaN(new Date(value).getTime())) {
    errors.push(message);
  }
};

const validateOptionalId = (errors, value, message) => {
  if (value === undefined || value === null || value === "") return;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    errors.push(message);
  }
};

const PASSWORD_POLICY_MESSAGE = "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.";

const isStrongPassword = (password) => (
  typeof password === "string"
  && password.length >= 8
  && /[A-Z]/.test(password)
  && /[a-z]/.test(password)
  && /\d/.test(password)
  && /[^a-zA-Z0-9]/.test(password)
);

const validatePasswordPolicy = (password) => (isStrongPassword(password) ? [] : [PASSWORD_POLICY_MESSAGE]);

const validateAuthInput = ({ name, email, password }, options = {}) => {
  const errors = [];

  if (options.requireName && !isNonEmptyString(name)) {
    errors.push("Name is required");
  }

  if (!isValidEmail(email)) {
    errors.push("Valid email is required");
  }

  if (options.requirePassword !== false) {
    if (!isNonEmptyString(password)) {
      errors.push("Password is required");
    } else if (options.enforcePasswordPolicy) {
      errors.push(...validatePasswordPolicy(password));
    }
  }

  return errors;
};

const validateEmployeeUpdateInput = ({ name, email, password }) => {
  const errors = [];

  if (name !== undefined && !isNonEmptyString(name)) {
    errors.push("Name cannot be empty");
  }

  if (email !== undefined && !isValidEmail(email)) {
    errors.push("Valid email is required");
  }

  if (password !== undefined) {
    if (!isNonEmptyString(password)) {
      errors.push("Password cannot be empty");
    } else {
      errors.push(...validatePasswordPolicy(password));
    }
  }

  return errors;
};

const validateEmployeeProfileInput = ({ department, phone, designation, avatar, joiningDate, lastWorkingDate, exitDate, exitReason, status, departmentId, designationId, reportingManagerId }) => {
  const errors = [];

  validateOptionalString(errors, department, "Department must be a string");
  validateOptionalString(errors, phone, "Phone must be a string");
  validateOptionalString(errors, designation, "Designation must be a string");
  validateOptionalString(errors, avatar, "Avatar must be a string");
  validateOptionalString(errors, exitReason, "Exit reason must be a string");
  validateOptionalString(errors, status, "Status must be a string");
  validateOptionalDate(errors, joiningDate, "Joining date must be a valid date");
  validateOptionalDate(errors, lastWorkingDate, "Last working date must be a valid date");
  validateOptionalDate(errors, exitDate, "Exit date must be a valid date");
  validateOptionalId(errors, departmentId, "Department id must be a positive integer");
  validateOptionalId(errors, designationId, "Designation id must be a positive integer");
  validateOptionalId(errors, reportingManagerId, "Reporting manager id must be a positive integer");

  if (joiningDate && lastWorkingDate) {
    const joined = new Date(joiningDate);
    const lastWorking = new Date(lastWorkingDate);
    if (!Number.isNaN(joined.getTime()) && !Number.isNaN(lastWorking.getTime()) && lastWorking < joined) {
      errors.push("Last working date cannot be before joining date");
    }
  }

  if (joiningDate && exitDate) {
    const joined = new Date(joiningDate);
    const exited = new Date(exitDate);
    if (!Number.isNaN(joined.getTime()) && !Number.isNaN(exited.getTime()) && exited < joined) {
      errors.push("Exit date cannot be before joining date");
    }
  }

  return errors;
};

const validateCompensationInput = ({ salary, salaryEffectiveFrom }, options = {}) => {
  const errors = [];

  if (options.requireSalary && (salary === undefined || salary === null || salary === "")) {
    errors.push("Salary is required");
  }

  if (salary !== undefined && salary !== null && salary !== "") {
    const numericSalary = Number(salary);
    if (!Number.isFinite(numericSalary) || numericSalary <= 0) {
      errors.push("Salary must be a positive number");
    }
  }

  validateOptionalDate(errors, salaryEffectiveFrom, "Salary effective date must be a valid date");

  return errors;
};

const validateLeaveRequestInput = ({ type, startDate, endDate, reason }) => {
  const errors = [];

  if (!isNonEmptyString(type)) {
    errors.push("Leave type is required");
  }

  if (!isNonEmptyString(startDate) || Number.isNaN(new Date(startDate).getTime())) {
    errors.push("Valid start date is required");
  }

  if (!isNonEmptyString(endDate) || Number.isNaN(new Date(endDate).getTime())) {
    errors.push("Valid end date is required");
  }

  if (isNonEmptyString(startDate) && isNonEmptyString(endDate)) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && start > end) {
      errors.push("Start date must be before or equal to end date");
    }
  }

  if (!isNonEmptyString(reason) || reason.trim().length < 5) {
    errors.push("Reason must be at least 5 characters");
  }

  return errors;
};

module.exports = {
  PASSWORD_POLICY_MESSAGE,
  validateAuthInput,
  validateCompensationInput,
  validateEmployeeUpdateInput,
  validateEmployeeProfileInput,
  validateLeaveRequestInput,
  validateOptionalId,
  validatePasswordPolicy,
};
