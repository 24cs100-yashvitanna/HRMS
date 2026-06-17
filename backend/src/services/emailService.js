const nodemailer = require("nodemailer");

const env = require("../config/env");

let smtpTransport;

const getSmtpTransport = () => {
  if (!env.smtp.host) {
    const error = new Error("SMTP_HOST must be configured before email can be sent");
    error.statusCode = 503;
    throw error;
  }

  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      family: 4,
      connectionTimeout: env.smtp.connectionTimeout,
      greetingTimeout: env.smtp.greetingTimeout,
      socketTimeout: env.smtp.socketTimeout,
      ...(env.smtp.user
        ? { auth: { user: env.smtp.user, pass: env.smtp.password } }
        : {}),
    });
  }

  return smtpTransport;
};

const send = async ({ to, subject, text, html }) => {
  if (env.mailProvider === "console" && env.nodeEnv !== "production") {
    console.log(`[email:${to}] ${subject}\n${text}`);
    return { provider: "console", accepted: [to] };
  }

  if (env.mailProvider === "smtp") {
    try {
      const result = await getSmtpTransport().sendMail({
        from: env.mailFrom,
        to,
        subject,
        text,
        html,
      });
      return { provider: "smtp", messageId: result.messageId, accepted: result.accepted };
    } catch (error) {
      console.error("SMTP email delivery failed", {
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.secure,
        family: 4,
        connectionTimeout: env.smtp.connectionTimeout,
        greetingTimeout: env.smtp.greetingTimeout,
        socketTimeout: env.smtp.socketTimeout,
        to,
        subject,
        code: error.code,
        command: error.command,
        message: error.message,
      });
      throw error;
    }
  }

  const error = new Error("MAIL_PROVIDER must be set to smtp for production email delivery");
  error.statusCode = 503;
  throw error;
};

const sendPasswordLink = async ({ employee, url, purpose }) => {
  const isInvite = purpose === "invite";
  return send({
    to: employee.email,
    subject: isInvite ? "Set up your HRMS account" : "Reset your HRMS password",
    text: `${isInvite ? "Set your password" : "Reset your password"} using this secure link: ${url}`,
    html: `<p>${isInvite ? "Set your password" : "Reset your password"}:</p><p><a href="${url}">${url}</a></p>`,
  });
};

module.exports = {
  send,
  sendPasswordLink,
};
