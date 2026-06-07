-- Extend performance reviews for monthly manager evaluations while preserving
-- existing review-cycle data.
ALTER TABLE "PerformanceReview"
  ALTER COLUMN "managerRating" TYPE DECIMAL(4,2) USING "managerRating"::DECIMAL(4,2),
  ADD COLUMN IF NOT EXISTS "strengths" TEXT,
  ADD COLUMN IF NOT EXISTS "improvementAreas" TEXT,
  ADD COLUMN IF NOT EXISTS "actionItems" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewMonth" TEXT,
  ADD COLUMN IF NOT EXISTS "sharedWithEmployee" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMP(3);

UPDATE "PerformanceReview" review
SET "reviewMonth" = to_char(cycle."periodStart", 'YYYY-MM')
FROM "PerformanceReviewCycle" cycle
WHERE review."cycleId" = cycle."id"
  AND review."reviewMonth" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "PerformanceReview_employeeId_reviewMonth_key"
  ON "PerformanceReview"("employeeId", "reviewMonth");

CREATE INDEX IF NOT EXISTS "PerformanceReview_reviewMonth_status_idx"
  ON "PerformanceReview"("reviewMonth", "status");

CREATE TABLE IF NOT EXISTS "PerformanceParameter" (
  "id" SERIAL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "department" TEXT,
  "departmentId" INTEGER,
  "weight" DECIMAL(5,2) NOT NULL DEFAULT 1,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdById" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PerformanceParameter_departmentId_fkey"
    FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "PerformanceParameter_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "PerformanceParameter_departmentId_department_isActive_idx"
  ON "PerformanceParameter"("departmentId", "department", "isActive");

INSERT INTO "PerformanceParameter" ("name", "description", "department", "weight", "isActive", "createdAt", "updatedAt")
SELECT seed.name, seed.description, NULL, 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (
  VALUES
    ('Quality of Work', 'Accuracy, reliability, and completeness of work delivered.'),
    ('Ownership', 'Accountability, follow-through, and responsibility for outcomes.'),
    ('Collaboration', 'Teamwork, communication, and cross-functional cooperation.'),
    ('Timeliness', 'Ability to meet agreed timelines and priorities.')
) AS seed(name, description)
WHERE NOT EXISTS (SELECT 1 FROM "PerformanceParameter");
