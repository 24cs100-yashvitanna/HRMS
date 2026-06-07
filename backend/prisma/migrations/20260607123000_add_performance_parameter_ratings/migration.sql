CREATE TABLE IF NOT EXISTS "PerformanceParameterRating" (
  "id" SERIAL PRIMARY KEY,
  "reviewId" INTEGER NOT NULL,
  "parameterId" INTEGER NOT NULL,
  "rating" DECIMAL(4,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PerformanceParameterRating_reviewId_fkey"
    FOREIGN KEY ("reviewId") REFERENCES "PerformanceReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "PerformanceParameterRating_parameterId_fkey"
    FOREIGN KEY ("parameterId") REFERENCES "PerformanceParameter"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "PerformanceParameterRating_reviewId_parameterId_key"
  ON "PerformanceParameterRating"("reviewId", "parameterId");

CREATE INDEX IF NOT EXISTS "PerformanceParameterRating_parameterId_idx"
  ON "PerformanceParameterRating"("parameterId");

-- Preserve existing completed monthly scores by copying the previous overall
-- manager score onto each applicable parameter. Future scores are calculated
-- from parameter ratings.
INSERT INTO "PerformanceParameterRating" ("reviewId", "parameterId", "rating", "createdAt", "updatedAt")
SELECT review."id", parameter."id", review."managerRating", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "PerformanceReview" review
JOIN "Employee" employee ON employee."id" = review."employeeId"
JOIN "PerformanceParameter" parameter ON parameter."isActive" = true
WHERE review."managerRating" IS NOT NULL
  AND (
    (parameter."departmentId" IS NULL AND parameter."department" IS NULL)
    OR parameter."departmentId" = employee."departmentId"
    OR parameter."department" = employee."department"
  )
  AND NOT EXISTS (
    SELECT 1
    FROM "PerformanceParameterRating" existing
    WHERE existing."reviewId" = review."id"
      AND existing."parameterId" = parameter."id"
  );
