import { lifecycleService } from "@/services/lifecycleService";

export const onboardingService = {
  fetchOnboarding: () => lifecycleService.fetchLifecycle("onboarding"),
  updateTask: (itemId, completed, note = "") => lifecycleService.updateTask(itemId, { completed, note }),
};
