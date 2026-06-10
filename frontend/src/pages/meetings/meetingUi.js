export const MEETING_TYPES = [
  "Team Meeting",
  "One-on-One",
  "Interview",
  "Performance Review",
  "Training",
  "Client Meeting",
  "All Hands",
  "Other",
];

export const STATUS_STYLES = {
  Scheduled: "border-primary/20 bg-primary/10 text-primary",
  Ongoing: "border-success/20 bg-success/10 text-success",
  Completed: "border-border bg-muted text-muted-foreground",
  Cancelled: "border-destructive/20 bg-destructive/10 text-destructive",
};

export const formatMeetingDate = (value) => new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
}).format(new Date(value));

export const formatMeetingTime = (value) => new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
}).format(new Date(value));

export const localDateValue = (value) => {
  const date = value ? new Date(value) : new Date();
  const offset = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
};

export const localTimeValue = (value) => {
  const date = value ? new Date(value) : new Date();
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
};
