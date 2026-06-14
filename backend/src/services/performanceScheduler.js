const performanceService = require("./performanceService");

const INTERVAL_MS = 15 * 60 * 1000;

const startPerformanceScheduler = () => {
  const run = () => {
    performanceService.processPerformanceLifecycle().catch((error) => {
      console.error("Performance lifecycle scheduler failed", error);
    });
  };

  run();
  const timer = setInterval(run, INTERVAL_MS);
  timer.unref();
  return timer;
};

module.exports = { startPerformanceScheduler };
