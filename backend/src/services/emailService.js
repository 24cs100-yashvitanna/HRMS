const nodemailer = require("nodemailer");

const env = require("../config/env");

let smtpTransport;

const parseSender = (value) => {
  const sender = String(value || "").trim();
  const match = sender.match(/^(.*)<([^>]+)>$/);

  if (match) {
    const name = match[1].trim().replace(/^"|"$/g, "");
    return {
      email: match[2].trim(),
      ...(name ? { name } : {}),
    };
  }

  return { email: sender };
};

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

  if (env.mailProvider === "brevo_api") {
    if (!env.brevo.apiKey) {
      const error = new Error("BREVO_API_KEY must be configured before Brevo email can be sent");
      error.statusCode = 503;
      throw error;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.brevo.timeoutMs);

    try {
      const response = await fetch(env.brevo.apiUrl, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "api-key": env.brevo.apiKey,
        },
        body: JSON.stringify({
          sender: parseSender(env.mailFrom),
          to: [{ email: to }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
        signal: controller.signal,
      });

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(body.message || `Brevo email delivery failed with status ${response.status}`);
        error.statusCode = response.status;
        error.code = body.code;
        throw error;
      }

      return { provider: "brevo_api", messageId: body.messageId, accepted: [to] };
    } catch (error) {
      const isTimeout = error.name === "AbortError";
      console.error("Brevo email delivery failed", {
        apiUrl: env.brevo.apiUrl,
        timeoutMs: env.brevo.timeoutMs,
        to,
        subject,
        statusCode: error.statusCode,
        code: isTimeout ? "BREVO_API_TIMEOUT" : error.code,
        message: isTimeout ? "Brevo API request timed out" : error.message,
      });
      throw error;
    } finally {
      clearTimeout(timeout);
    }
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

  const error = new Error("MAIL_PROVIDER must be set to smtp or brevo_api for production email delivery");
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
