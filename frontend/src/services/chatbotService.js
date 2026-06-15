import { apiClient } from "@/services/apiClient";

export const chatbotService = {
  async getCapabilities() {
    const response = await apiClient.get("/chat/capabilities");
    return response.data.data;
  },

  async sendMessage({ message, history }) {
    const response = await apiClient.post("/chat", { message, history }, { timeout: 125000 });
    return response.data.data;
  },
};
