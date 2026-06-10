const crypto = require("crypto");

const prisma = require("../database/prisma");
const env = require("../config/env");
const emailService = require("./emailService");

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const issueToken = async ({ employee, type }) => {
  const token = crypto.randomBytes(32).toString("base64url");
  const durationMs = type === "invite"
    ? env.inviteTokenHours * 60 * 60 * 1000
    : env.resetTokenMinutes * 60 * 1000;

  await prisma.$transaction([
    prisma.accountToken.updateMany({
      where: { employeeId: employee.id, type, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.accountToken.create({
      data: {
        employeeId: employee.id,
        type,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + durationMs),
      },
    }),
  ]);

  const url = `${env.clientUrl}/reset-password?token=${encodeURIComponent(token)}&type=${type}`;
  await emailService.sendPasswordLink({ employee, url, purpose: type });

  return {
    expiresAt: new Date(Date.now() + durationMs),
    ...(env.nodeEnv !== "production" ? { previewUrl: url } : {}),
  };
};

module.exports = {
  hashToken,
  issueToken,
};
