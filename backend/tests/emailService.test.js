const test = require("node:test");
const assert = require("node:assert/strict");

const env = require("../src/config/env");
const emailService = require("../src/services/emailService");

const originals = {
  mailProvider: env.mailProvider,
  mailFrom: env.mailFrom,
  brevo: { ...env.brevo },
  fetch: global.fetch,
  consoleError: console.error,
};

const restoreMocks = () => {
  env.mailProvider = originals.mailProvider;
  env.mailFrom = originals.mailFrom;
  env.brevo = { ...originals.brevo };
  global.fetch = originals.fetch;
  console.error = originals.consoleError;
};

test.afterEach(restoreMocks);

test("Brevo API provider sends transactional email over HTTPS", async () => {
  let capturedRequest;
  env.mailProvider = "brevo_api";
  env.mailFrom = "HRMS <khushiun667@gmail.com>";
  env.brevo = {
    apiKey: "test-api-key",
    apiUrl: "https://api.brevo.com/v3/smtp/email",
    timeoutMs: 20000,
  };
  global.fetch = async (url, options) => {
    capturedRequest = {
      url,
      options: {
        ...options,
        body: JSON.parse(options.body),
      },
    };
    return {
      ok: true,
      json: async () => ({ messageId: "brevo-message-id" }),
    };
  };

  const result = await emailService.send({
    to: "employee@example.com",
    subject: "Set up your HRMS account",
    text: "Set your password using this secure link.",
    html: "<p>Set your password</p>",
  });

  assert.equal(result.provider, "brevo_api");
  assert.equal(result.messageId, "brevo-message-id");
  assert.equal(capturedRequest.url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(capturedRequest.options.method, "POST");
  assert.equal(capturedRequest.options.headers["api-key"], "test-api-key");
  assert.deepEqual(capturedRequest.options.body.sender, {
    email: "khushiun667@gmail.com",
    name: "HRMS",
  });
  assert.deepEqual(capturedRequest.options.body.to, [{ email: "employee@example.com" }]);
  assert.equal(capturedRequest.options.body.subject, "Set up your HRMS account");
  assert.equal(capturedRequest.options.body.textContent, "Set your password using this secure link.");
  assert.equal(capturedRequest.options.body.htmlContent, "<p>Set your password</p>");
});

test("Brevo API provider surfaces delivery failures", async () => {
  env.mailProvider = "brevo_api";
  env.mailFrom = "khushiun667@gmail.com";
  env.brevo = {
    apiKey: "test-api-key",
    apiUrl: "https://api.brevo.com/v3/smtp/email",
    timeoutMs: 20000,
  };
  console.error = () => {};
  global.fetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ code: "unauthorized", message: "Invalid API key" }),
  });

  await assert.rejects(
    () => emailService.send({
      to: "employee@example.com",
      subject: "Reset your HRMS password",
      text: "Reset your password.",
      html: "<p>Reset your password</p>",
    }),
    (error) => {
      assert.equal(error.statusCode, 401);
      assert.equal(error.code, "unauthorized");
      assert.equal(error.message, "Invalid API key");
      return true;
    }
  );
});
