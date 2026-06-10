const MEETING_TYPES = new Set([
  "Team Meeting",
  "One-on-One",
  "Interview",
  "Performance Review",
  "Training",
  "Client Meeting",
  "All Hands",
  "Other",
]);

const positiveIds = (value) => (
  Array.isArray(value)
    ? [...new Set(value.map(Number).filter((id) => Number.isInteger(id) && id > 0))]
    : []
);

const normalizeMeetingInput = (input = {}) => {
  const value = {
    title: typeof input.title === "string" ? input.title.trim() : input.title,
    description: typeof input.description === "string" ? input.description.trim() : input.description,
    meetingType: typeof input.meetingType === "string" ? input.meetingType.trim() : input.meetingType,
    startAt: input.startAt,
    endAt: input.endAt,
    meetingLink: typeof input.meetingLink === "string" ? input.meetingLink.trim() : input.meetingLink,
  };
  ["participantIds", "departmentIds", "teamIds"].forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(input, key)) value[key] = positiveIds(input[key]);
  });
  return value;
};

const validExternalLink = (value) => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
};

const validateMeetingInput = (input, { partial = false } = {}) => {
  const value = normalizeMeetingInput(input);
  const errors = [];
  const required = (key) => !partial || Object.prototype.hasOwnProperty.call(input || {}, key);

  if (required("title") && (typeof value.title !== "string" || !value.title)) {
    errors.push("Meeting title is required");
  } else if (typeof value.title === "string" && value.title.length > 160) {
    errors.push("Meeting title must be 160 characters or fewer");
  }

  if (value.description !== undefined && value.description !== null && typeof value.description !== "string") {
    errors.push("Meeting description must be a string");
  } else if (typeof value.description === "string" && value.description.length > 5000) {
    errors.push("Meeting description must be 5000 characters or fewer");
  }

  if (required("meetingType") && !MEETING_TYPES.has(value.meetingType)) {
    errors.push("Meeting type is invalid");
  }

  if (required("meetingLink") && (typeof value.meetingLink !== "string" || !validExternalLink(value.meetingLink))) {
    errors.push("A valid external meeting link is required");
  }

  const startAt = value.startAt ? new Date(value.startAt) : null;
  const endAt = value.endAt ? new Date(value.endAt) : null;
  if (required("startAt") && (!startAt || Number.isNaN(startAt.getTime()))) {
    errors.push("Valid meeting start date and time are required");
  }
  if (required("endAt") && (!endAt || Number.isNaN(endAt.getTime()))) {
    errors.push("Valid meeting end date and time are required");
  }
  if (startAt && endAt && !Number.isNaN(startAt.getTime()) && !Number.isNaN(endAt.getTime()) && endAt <= startAt) {
    errors.push("Meeting end time must be after start time");
  }

  const selectorsProvided = ["participantIds", "departmentIds", "teamIds"]
    .some((key) => Object.prototype.hasOwnProperty.call(input || {}, key));
  if (!partial && !selectorsProvided) {
    errors.push("At least one participant, team, or department is required");
  }

  return { errors, value };
};

module.exports = {
  MEETING_TYPES,
  normalizeMeetingInput,
  validateMeetingInput,
};
