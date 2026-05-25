const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

const isValidEmail = (email) => {
  if (!isNonEmptyString(email)) {
    return false;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
};

const validateAuthInput = ({ name, email, password }, options = {}) => {
  const errors = [];

  if (options.requireName && !isNonEmptyString(name)) {
    errors.push("Name is required");
  }

  if (!isValidEmail(email)) {
    errors.push("Valid email is required");
  }

  if (!isNonEmptyString(password)) {
    errors.push("Password is required");
  } else if (password.length < 6) {
    errors.push("Password must be at least 6 characters");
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
    } else if (password.length < 6) {
      errors.push("Password must be at least 6 characters");
    }
  }

  return errors;
};

module.exports = {
  validateAuthInput,
  validateEmployeeUpdateInput,
};
