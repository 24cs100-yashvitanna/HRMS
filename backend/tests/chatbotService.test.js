const assert = require("node:assert/strict");
const test = require("node:test");

const chatbotToolService = require("../src/services/chatbotToolService");

const actor = {
  id: 4,
  role: "employee",
  directReportsCount: 0,
};

const jsonResponse = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
  text: async () => JSON.stringify(payload),
});

const withMockedChat = async ({ chatMessages, executeTool }, run) => {
  const originalFetch = global.fetch;
  const originalExecuteTool = chatbotToolService.executeTool;
  const requests = [];
  let chatIndex = 0;

  global.fetch = async (url, options = {}) => {
    if (url.endsWith("/api/tags")) {
      return jsonResponse({ models: [{ name: "llama3.1:8b", model: "llama3.1:8b" }] });
    }

    const body = JSON.parse(options.body);
    requests.push(body);
    return jsonResponse({ message: chatMessages[chatIndex++] });
  };
  chatbotToolService.executeTool = executeTool || originalExecuteTool;

  try {
    await run(requests);
  } finally {
    global.fetch = originalFetch;
    chatbotToolService.executeTool = originalExecuteTool;
  }
};

test("general messages are answered by the model without tool execution", async () => {
  const chatbotService = require("../src/services/chatbotService");
  const prompts = ["hi", "hello", "what can you do?", "help me"];

  for (const prompt of prompts) {
    await withMockedChat({
      chatMessages: [{
        role: "assistant",
        content: "Hello, I am the HRMS assistant. I can help with your profile, attendance, leave, and payroll.",
      }],
      executeTool: async () => assert.fail("General messages must not execute a tool"),
    }, async (requests) => {
      const result = await chatbotService.chat({ actor, message: prompt, history: [] });
      assert.equal(result.toolsUsed.length, 0);
      assert.match(result.answer, /HRMS assistant/i);
      assert.equal(requests.length, 1);
    });
  }
});

test("HRMS data messages execute only the model-selected secure tool", async () => {
  const chatbotService = require("../src/services/chatbotService");
  const cases = [
    ["show my profile", "getMyProfile"],
    ["show my attendance", "getMyAttendance"],
    ["show my leave", "getMyLeaves"],
    ["show my payroll", "getMyPayroll"],
  ];

  for (const [prompt, toolName] of cases) {
    const executed = [];
    await withMockedChat({
      chatMessages: [
        {
          role: "assistant",
          content: "",
          tool_calls: [{ function: { name: toolName, arguments: {} } }],
        },
        { role: "assistant", content: "Here is your requested HRMS information." },
      ],
      executeTool: async ({ actor: requestActor, name }) => {
        executed.push({ requestActor, name });
        return { available: true };
      },
    }, async (requests) => {
      const result = await chatbotService.chat({ actor, message: prompt, history: [] });
      assert.deepEqual(result.toolsUsed, [toolName]);
      assert.equal(executed[0].requestActor, actor);
      assert.equal(executed[0].name, toolName);
      assert.equal(requests.length, 2);
      assert.equal(JSON.stringify(requests).includes("employeeId"), false);
    });
  }
});

test("internal model text is replaced by a model-generated safe response", async () => {
  const chatbotService = require("../src/services/chatbotService");

  await withMockedChat({
    chatMessages: [
      { role: "assistant", content: "Route not found at /api/employees after tool call getMyProfile" },
      { role: "assistant", content: "I could not safely present that. Please rephrase your HRMS question." },
    ],
  }, async (requests) => {
    const result = await chatbotService.chat({ actor, message: "hello", history: [] });
    assert.equal(requests.length, 2);
    assert.equal(requests[1].messages.at(-1).content, "hello");
    assert.doesNotMatch(result.answer, /route|\/api\/|tool|function|getMyProfile|stack trace/i);
  });
});

test("internal text detector covers route and implementation leakage", () => {
  const { containsInternalText } = require("../src/services/chatbotService");
  assert.equal(containsInternalText("Route not found"), true);
  assert.equal(containsInternalText("Call /api/payroll"), true);
  assert.equal(containsInternalText("tool call getMyPayroll"), true);
  assert.equal(containsInternalText("Error\n at handler (app.js:10:2)"), true);
  assert.equal(containsInternalText("I can help with your attendance and leave."), false);
});
