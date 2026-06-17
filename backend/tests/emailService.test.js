const test = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");

const env = require("../src/config/env");

const originals = {
  mailProvider: env.mailProvider,
  mailFrom: env.mailFrom,
  smtp: { ...env.smtp },
  createTransport: nodemailer.createTransport,
  consoleError: console.error,
};

const loadEmailService = () => {
  delete require.cache[require.resolve("../src/services/emailService")];
  return require("../src/services/emailService");
};

const restoreMocks = () => {
  env.mailProvider = originals.mailProvider;
  env.mailFrom = originals.mailFrom;
  env.smtp = { ...originals.smtp };
  nodemailer.createTransport = originals.createTransport;
  console.error = originals.consoleError;
  delete require.cache[require.resolve("../src/services/emailService")];
};

test.afterEach(restoreMocks);

test("SMTP provider sends email with Gmail IPv4 and timeout configuration", async () => {
  let capturedOptions;
  let capturedMessage;
  env.mailProvider = "smtp";
  env.mailFrom = "khushiun667@gmail.com";
  env.smtp = {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    user: "khushiun667@gmail.com",
    password: "gmail-app-password",
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  };
  nodemailer.createTransport = (options) => {
    capturedOptions = options;
    return {
      sendMail: async (message) => {
        capturedMessage = message;
        return { messageId: "smtp-message-id", accepted: [message.to] };
      },
    };
  };

  const result = await loadEmailService().send({
    to: "employee@example.com",
    subject: "Set up your HRMS account",
    text: "Set your password using this secure link.",
    html: "<p>Set your password</p>",
  });

  assert.equal(result.provider, "smtp");
  assert.equal(result.messageId, "smtp-message-id");
  assert.deepEqual(capturedOptions, {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    family: 4,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    auth: {
      user: "khushiun667@gmail.com",
      pass: "gmail-app-password",
    },
  });
  assert.equal(capturedMessage.from, "khushiun667@gmail.com");
  assert.equal(capturedMessage.to, "employee@example.com");
});

test("SMTP provider logs clear delivery errors without exposing password", async () => {
  let loggedMeta;
  env.mailProvider = "smtp";
  env.mailFrom = "khushiun667@gmail.com";
  env.smtp = {
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    user: "khushiun667@gmail.com",
    password: "gmail-app-password",
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  };
  nodemailer.createTransport = () => ({
    sendMail: async () => {
      const error = new Error("Connection timeout");
      error.code = "ETIMEDOUT";
      error.command = "CONN";
      throw error;
    },
  });
  console.error = (message, meta) => {
    assert.equal(message, "SMTP email delivery failed");
    loggedMeta = meta;
  };

  await assert.rejects(
    () => loadEmailService().send({
      to: "employee@example.com",
      subject: "Set up your HRMS account",
      text: "Set your password using this secure link.",
      html: "<p>Set your password</p>",
    }),
    (error) => {
      assert.equal(error.code, "ETIMEDOUT");
      assert.equal(error.command, "CONN");
      return true;
    }
  );

  assert.equal(loggedMeta.host, "smtp.gmail.com");
  assert.equal(loggedMeta.family, 4);
  assert.equal(loggedMeta.connectionTimeout, 10000);
  assert.equal(loggedMeta.greetingTimeout, 10000);
  assert.equal(loggedMeta.socketTimeout, 20000);
  assert.equal(loggedMeta.password, undefined);
  assert.equal(loggedMeta.pass, undefined);
});
