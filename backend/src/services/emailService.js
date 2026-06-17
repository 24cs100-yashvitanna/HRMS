const { Resend } = require("resend");

const env = require("../config/env");

let resendClient;
let resendClientApiKey;

const isValidEmailAddress = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());

const getMailFrom = () => {
  const rawMailFrom = process.env.MAIL_FROM;
  const mailFrom = typeof rawMailFrom === "string" ? rawMailFrom.trim() : "";
  if (!mailFrom || !isValidEmailAddress(mailFrom)) {
    const error = new Error("MAIL_FROM not configured");
    error.statusCode = 503;
    throw error;
  }

  return mailFrom;
};

const getResendClient = () => {
  const resendApiKey = String(process.env.RESEND_API_KEY || "").trim();
  if (!resendApiKey) {
    const error = new Error("RESEND_API_KEY missing");
    error.statusCode = 503;
    throw error;
  }

  if (!resendClient || resendClientApiKey !== resendApiKey) {
    resendClient = new Resend(resendApiKey);
    resendClientApiKey = resendApiKey;
  }

  return resendClient;
};

const send = async ({ to, subject, html }) => {
  const from = getMailFrom();
  const resend = getResendClient();

  try {
    const result = await resend.emails.send({
      from,
      to,
      subject,
      html,
    });

    return {
      provider: "resend",
      messageId: result?.data?.id || result?.id || null,
      accepted: [to],
    };
  } catch (error) {
    console.error("Resend email delivery failed", {
      code: error.code,
      statusCode: error.statusCode,
      message: error.message,
    });

    const deliveryError = new Error("Email delivery failed");
    deliveryError.statusCode = error.statusCode || 502;
    deliveryError.cause = error;
    throw deliveryError;
  }
};

const sendPasswordLink = async ({ employee, url, purpose }) => {
  const isInvite = purpose === "invite";
  return send({
    to: employee.email,
    subject: isInvite ? "Set up your HRMS account" : "Reset your HRMS password",
    html: `<p>${isInvite ? "Set your password" : "Reset your password"}:</p><p><a href="${url}">${url}</a></p>`,
  });
};

module.exports = {
  send,
  sendPasswordLink,
};
