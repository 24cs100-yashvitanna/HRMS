const meetingService = require("./meetingService");

const INTERVAL_MS = 60 * 1000;

const startMeetingScheduler = () => {
  const run = () => {
    meetingService.processMeetingLifecycle().catch((error) => {
      console.error("Meeting lifecycle scheduler failed", error);
    });
  };

  run();
  const timer = setInterval(run, INTERVAL_MS);
  timer.unref();
  return timer;
};

module.exports = {
  startMeetingScheduler,
};
