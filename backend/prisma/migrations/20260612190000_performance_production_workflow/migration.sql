ALTER TABLE "PerformanceReview"
  DROP CONSTRAINT IF EXISTS "PerformanceReview_cycleId_fkey",
  DROP CONSTRAINT IF EXISTS "PerformanceReview_employeeId_fkey";

ALTER TABLE "PerformanceParameterRating"
  DROP CONSTRAINT IF EXISTS "PerformanceParameterRating_parameterId_fkey";

ALTER TABLE "PerformanceReview"
  ALTER COLUMN "cycleId" DROP NOT NULL,
  ALTER COLUMN "employeeId" DROP NOT NULL,
  ALTER COLUMN "status" SET DEFAULT 'Pending',
  ADD COLUMN "dueAt" TIMESTAMP(3),
  ADD COLUMN "acknowledgedAt" TIMESTAMP(3),
  ADD COLUMN "reopenedAt" TIMESTAMP(3),
  ADD COLUMN "reopenedById" INTEGER,
  ADD COLUMN "employeeSnapshot" JSONB,
  ADD COLUMN "managerSnapshot" JSONB,
  ADD COLUMN "parameterSnapshots" JSONB NOT NULL DEFAULT '[]';

UPDATE "PerformanceReview"
SET "status" = 'Pending'
WHERE "status" = 'Not Started';

UPDATE "PerformanceReview" review
SET
  "dueAt" = COALESCE(review."dueAt", cycle."periodEnd"),
  "employeeSnapshot" = jsonb_build_object(
    'id', employee."id",
    'name', employee."name",
    'email', employee."email",
    'department', employee."department",
    'departmentId', employee."departmentId",
    'designation', employee."designation",
    'designationId', employee."designationId",
    'joiningDate', employee."joiningDate"
  ),
  "managerSnapshot" = (
    SELECT jsonb_build_object(
      'id', manager."id",
      'name', manager."name",
      'email', manager."email"
    )
    FROM "Employee" manager
    WHERE manager."id" = review."managerId"
  )
FROM "PerformanceReviewCycle" cycle, "Employee" employee
WHERE cycle."id" = review."cycleId"
  AND employee."id" = review."employeeId";

ALTER TABLE "PerformanceParameterRating"
  ALTER COLUMN "parameterId" DROP NOT NULL,
  ADD COLUMN "parameterNameSnapshot" TEXT,
  ADD COLUMN "parameterWeightSnapshot" DECIMAL(5,2);

UPDATE "PerformanceParameterRating" rating
SET
  "parameterNameSnapshot" = parameter."name",
  "parameterWeightSnapshot" = parameter."weight"
FROM "PerformanceParameter" parameter
WHERE parameter."id" = rating."parameterId";

ALTER TABLE "PerformanceReview"
  ADD CONSTRAINT "PerformanceReview_cycleId_fkey"
    FOREIGN KEY ("cycleId") REFERENCES "PerformanceReviewCycle"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "PerformanceReview_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "PerformanceReview_reopenedById_fkey"
    FOREIGN KEY ("reopenedById") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PerformanceParameterRating"
  ADD CONSTRAINT "PerformanceParameterRating_parameterId_fkey"
    FOREIGN KEY ("parameterId") REFERENCES "PerformanceParameter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "PerformanceNotification" (
  "id" SERIAL NOT NULL,
  "reviewId" INTEGER,
  "cycleId" INTEGER,
  "recipientId" INTEGER NOT NULL,
  "type" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "payload" JSONB NOT NULL DEFAULT '{}',
  "readAt" TIMESTAMP(3),
  "emailedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PerformanceNotification_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PerformanceNotification_recipientId_eventKey_key"
  ON "PerformanceNotification"("recipientId", "eventKey");
CREATE INDEX "PerformanceNotification_recipientId_readAt_createdAt_idx"
  ON "PerformanceNotification"("recipientId", "readAt", "createdAt");
CREATE INDEX "PerformanceNotification_reviewId_type_idx"
  ON "PerformanceNotification"("reviewId", "type");
CREATE INDEX "PerformanceNotification_cycleId_type_idx"
  ON "PerformanceNotification"("cycleId", "type");

ALTER TABLE "PerformanceNotification"
  ADD CONSTRAINT "PerformanceNotification_reviewId_fkey"
    FOREIGN KEY ("reviewId") REFERENCES "PerformanceReview"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "PerformanceNotification_cycleId_fkey"
    FOREIGN KEY ("cycleId") REFERENCES "PerformanceReviewCycle"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "PerformanceNotification_recipientId_fkey"
    FOREIGN KEY ("recipientId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
