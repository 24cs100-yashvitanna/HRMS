const env = require("../config/env");
const chatbotService = require("../services/chatbotService");
const chatbotToolService = require("../services/chatbotToolService");
const { sendSuccess } = require("../utils/apiResponse");

const getCapabilities = async (req, res, next) => {
  try {
    return sendSuccess(res, 200, "Chatbot capabilities fetched successfully", {
      model: env.ollamaModel,
      capabilities: chatbotToolService.getCapabilities(req.employee),
    });
  } catch (error) {
    return next(error);
  }
};

const chat = async (req, res, next) => {
  try {
    const result = await chatbotService.chat({
      actor: req.employee,
      message: req.body?.message,
      history: req.body?.history,
    });

    return sendSuccess(res, 200, "Chatbot response generated successfully", result);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  chat,
  getCapabilities,
};
