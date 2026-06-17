const test = require("node:test");
const assert = require("node:assert/strict");
const resendPackage = require("resend");

const originals = {
  mailFrom: process.env.MAIL_FROM,
  resendApiKey: process.env.RESEND_API_KEY,
  Resend: resendPackage.Resend,
  consoleError: console.error,
};

const loadEmailService = () => {
  delete require.cache[require.resolve("../src/services/emailService")];
  return require("../src/services/emailService");
};

const restoreMocks = () => {
  if (originals.mailFrom === undefined) {
    delete process.env.MAIL_FROM;
  } else {
    process.env.MAIL_FROM = originals.mailFrom;
  }

  if (originals.resendApiKey === undefined) {
    delete process.env.RESEND_API_KEY;
  } else {
    process.env.RESEND_API_KEY = originals.resendApiKey;
  }

  resendPackage.Resend = originals.Resend;
  console.error = originals.consoleError;
  delete require.cache[require.resolve("../src/services/emailService")];
};

test.afterEach(restoreMocks);

test("Resend provider sends transactional email", async () => {
  let capturedApiKey;
  let capturedMessage;
  const configuredSender = "sender@example.com";
  process.env.MAIL_FROM = configuredSender;
  process.env.RESEND_API_KEY = "re_test_key";
  resendPackage.Resend = class MockResend {
    constructor(apiKey) {
      capturedApiKey = apiKey;
      this.emails = {
        send: async (message) => {
          capturedMessage = message;
          return { data: { id: "resend-message-id" } };
        },
      };
    }
  };

  const result = await loadEmailService().send({
    to: "employee@example.com",
    subject: "Set up your HRMS account",
    html: "<p>Set your password</p>",
  });

  assert.equal(capturedApiKey, "re_test_key");
  assert.equal(capturedMessage.from, configuredSender);
  assert.equal(capturedMessage.to, "employee@example.com");
  assert.equal(capturedMessage.subject, "Set up your HRMS account");
  assert.equal(capturedMessage.html, "<p>Set your password</p>");
  assert.equal(result.provider, "resend");
  assert.equal(result.messageId, "resend-message-id");
});

test("Resend provider ignores caller supplied from values", async () => {
  let capturedMessage;
  const configuredSender = "sender@example.com";
  process.env.MAIL_FROM = configuredSender;
  process.env.RESEND_API_KEY = "re_test_key";
  resendPackage.Resend = class MockResend {
    constructor() {
      this.emails = {
        send: async (message) => {
          capturedMessage = message;
          return { data: { id: "resend-message-id" } };
        },
      };
    }
  };

  const message = {
    to: "employee@example.com",
    subject: "Set up your HRMS account",
    html: "<p>Set your password</p>",
  };
  message.from = ["onboarding", ""].join("@");

  await loadEmailService().send(message);

  assert.equal(capturedMessage.from, configuredSender);
});

test("sendPasswordLink uses Resend sender for reset emails", async () => {
  let capturedMessage;
  const configuredSender = "sender@example.com";
  process.env.MAIL_FROM = configuredSender;
  process.env.RESEND_API_KEY = "re_test_key";
  resendPackage.Resend = class MockResend {
    constructor() {
      this.emails = {
        send: async (message) => {
          capturedMessage = message;
          return { data: { id: "resend-message-id" } };
        },
      };
    }
  };

  await loadEmailService().sendPasswordLink({
    employee: { email: "any.recipient@example.com" },
    url: "https://example.com/reset-password?token=token&type=reset",
    purpose: "reset",
  });

  assert.equal(capturedMessage.from, configuredSender);
  assert.equal(capturedMessage.to, "any.recipient@example.com");
  assert.equal(capturedMessage.subject, "Reset your HRMS password");
});

test("Resend provider throws clear errors without exposing API key", async () => {
  let loggedMeta;
  process.env.MAIL_FROM = "sender@example.com";
  process.env.RESEND_API_KEY = "re_secret_key";
  resendPackage.Resend = class MockResend {
    constructor() {
      this.emails = {
        send: async () => {
          const error = new Error("Unauthorized");
          error.statusCode = 401;
          error.code = "invalid_api_key";
          throw error;
        },
      };
    }
  };
  console.error = (message, meta) => {
    assert.equal(message, "Resend email delivery failed");
    loggedMeta = meta;
  };

  await assert.rejects(
    () => loadEmailService().send({
      to: "employee@example.com",
      subject: "Set up your HRMS account",
      html: "<p>Set your password</p>",
    }),
    (error) => {
      assert.equal(error.statusCode, 401);
      assert.equal(error.message, "Email delivery failed");
      return true;
    }
  );

  assert.equal(loggedMeta.code, "invalid_api_key");
  assert.equal(loggedMeta.apiKey, undefined);
  assert.equal(loggedMeta.resendApiKey, undefined);
  assert.equal(loggedMeta.to, undefined);
  assert.equal(loggedMeta.html, undefined);
  assert.equal(loggedMeta.from, undefined);
  assert.equal(loggedMeta.subject, undefined);
});

test("Resend provider requires MAIL_FROM", async () => {
  process.env.MAIL_FROM = "invalid-sender";
  process.env.RESEND_API_KEY = "re_test_key";

  await assert.rejects(
    () => loadEmailService().send({
      to: "employee@example.com",
      subject: "Set up your HRMS account",
      html: "<p>Set your password</p>",
    }),
    (error) => {
      assert.equal(error.statusCode, 503);
      assert.equal(error.message, "MAIL_FROM not configured");
      return true;
    }
  );
});

test("Resend provider requires RESEND_API_KEY", async () => {
  process.env.MAIL_FROM = "sender@example.com";
  process.env.RESEND_API_KEY = "";

  await assert.rejects(
    () => loadEmailService().send({
      to: "employee@example.com",
      subject: "Set up your HRMS account",
      html: "<p>Set your password</p>",
    }),
    (error) => {
      assert.equal(error.statusCode, 503);
      assert.equal(error.message, "RESEND_API_KEY missing");
      return true;
    }
  );
});
