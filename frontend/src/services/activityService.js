import { apiClient } from "@/services/apiClient";
import { getApiList } from "@/services/apiResponse";

export const activityService = {
  fetchActivityFeed: async (take = 12) => {
    const response = await apiClient.get("/activity", { params: { take } });
    return getApiList(response, "activityFeed");
  },
};
