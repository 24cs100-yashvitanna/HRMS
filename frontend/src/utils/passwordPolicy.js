export const PASSWORD_POLICY_MESSAGE = "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.";

export const passwordRequirements = [
  { id: "length", label: "At least 8 characters", test: (value) => String(value || "").length >= 8 },
  { id: "uppercase", label: "At least one uppercase letter", test: (value) => /[A-Z]/.test(String(value || "")) },
  { id: "lowercase", label: "At least one lowercase letter", test: (value) => /[a-z]/.test(String(value || "")) },
  { id: "number", label: "At least one number", test: (value) => /\d/.test(String(value || "")) },
  { id: "special", label: "At least one special character", test: (value) => /[^a-zA-Z0-9]/.test(String(value || "")) },
];

export const isStrongPassword = (value) => passwordRequirements.every((requirement) => requirement.test(value));
