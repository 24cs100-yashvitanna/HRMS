const { sendError } = require("../utils/apiResponse");
const prisma = require("../database/prisma");

const createRateLimit = ({ windowMs, max, message }) => async (req, res, next) => {
  const key = `${req.ip}:${req.path}`;
  const now = Date.now();
  const resetAt = new Date(now + windowMs);

  try {
    const [bucket] = await prisma.$queryRaw`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt", "updatedAt")
      VALUES (${key}, 1, ${resetAt}, NOW())
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitBucket"."resetAt" <= NOW() THEN 1
          ELSE "RateLimitBucket"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "RateLimitBucket"."resetAt" <= NOW() THEN ${resetAt}
          ELSE "RateLimitBucket"."resetAt"
        END,
        "updatedAt" = NOW()
      RETURNING "count", "resetAt"
    `;

    res.setHeader("RateLimit-Limit", max);
    res.setHeader("RateLimit-Remaining", Math.max(0, max - bucket.count));
    res.setHeader("RateLimit-Reset", Math.ceil(bucket.resetAt.getTime() / 1000));

    if (bucket.count > max) {
      res.setHeader("Retry-After", Math.max(1, Math.ceil((bucket.resetAt.getTime() - now) / 1000)));
      return sendError(res, 429, message);
    }

    if (Math.random() < 0.01) {
      prisma.rateLimitBucket.deleteMany({
        where: { resetAt: { lt: new Date(now - windowMs) } },
      }).catch(() => {});
    }

    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createRateLimit,
};
