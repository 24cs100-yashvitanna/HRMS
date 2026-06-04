const lifecycleService = require("./lifecycleService");

const getOnboarding = ({ actor }) => lifecycleService.getLifecycle({
  actor,
  type: "onboarding",
  ensureSelf: true,
});

const updateTask = ({ actor, itemId, completed, note, documentName }) => lifecycleService.updateTask({
  actor,
  taskId: itemId,
  completed,
  note,
  documentName,
});

module.exports = {
  getOnboarding,
  updateTask,
};
