const crypto = require("crypto");

const prisma = require("../database/prisma");
const env = require("../config/env");
const emailService = require("./emailService");

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const normalizeType = (type) => type === "invite" ? "invite" : "reset";

const issueToken = async ({ employee, type }) => {
  const tokenType = normalizeType(type);
  const token = crypto.randomBytes(32).toString("base64url");
  const durationMs = tokenType === "invite"
    ? env.inviteTokenHours * 60 * 60 * 1000
    : env.resetTokenMinutes * 60 * 1000;

  await prisma.$transaction([
    prisma.accountToken.updateMany({
      where: { employeeId: employee.id, type: tokenType, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.accountToken.create({
      data: {
        employeeId: employee.id,
        type: tokenType,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + durationMs),
      },
    }),
  ]);

  const url = `${env.clientUrl}/reset-password?token=${encodeURIComponent(token)}&type=${tokenType}`;
  await emailService.sendPasswordLink({ employee, url, purpose: tokenType });

  return {
    expiresAt: new Date(Date.now() + durationMs),
    ...(env.nodeEnv !== "production" ? { previewUrl: url } : {}),
  };
};

const getValidToken = async ({ token, type }) => {
  const tokenType = normalizeType(type);
  const accountToken = await prisma.accountToken.findUnique({
    where: { tokenHash: hashToken(String(token || "")) },
    include: { employee: true },
  });

  if (
    !accountToken
    || accountToken.type !== tokenType
    || accountToken.usedAt
    || accountToken.expiresAt <= new Date()
  ) {
    const error = new Error("Password link is invalid or has expired");
    error.statusCode = 400;
    throw error;
  }

  return accountToken;
};

module.exports = {
  getValidToken,
  hashToken,
  issueToken,
};
