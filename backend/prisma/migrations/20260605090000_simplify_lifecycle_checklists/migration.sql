-- Simplify lifecycle data from workflow/template behavior to company checklist behavior.

ALTER TABLE "LifecycleTask" ALTER COLUMN "status" SET DEFAULT 'Not Started';

UPDATE "LifecycleTemplate"
SET "name" = CASE
    WHEN "type" = 'onboarding' THEN 'Default Onboarding Checklist'
    WHEN "type" = 'offboarding' THEN 'Default Offboarding Checklist'
    ELSE "name"
  END,
  "isDefault" = true,
  "isActive" = true
WHERE "type" IN ('onboarding', 'offboarding')
  AND "isDefault" = true;

UPDATE "LifecycleTemplate"
SET "isActive" = false,
    "isDefault" = false
WHERE "type" IN ('onboarding', 'offboarding')
  AND "name" NOT IN ('Default Onboarding Checklist', 'Default Offboarding Checklist');

UPDATE "LifecycleTaskTemplate"
SET "assigneeType" = 'Employee',
    "assigneeRole" = NULL,
    "assigneeDepartment" = NULL,
    "requiresApproval" = false,
    "dueDays" = NULL;

UPDATE "LifecycleTaskTemplate"
SET "isActive" = false
WHERE "templateId" IN (
  SELECT "id" FROM "LifecycleTemplate"
  WHERE "name" IN ('Default Onboarding Checklist', 'Default Offboarding Checklist')
    AND "isDefault" = true
);

INSERT INTO "LifecycleTaskTemplate" (
  "templateId", "title", "description", "assigneeType", "assigneeRole", "assigneeDepartment",
  "required", "requiresDocument", "requiresApproval", "dueDays", "sortOrder", "isActive", "updatedAt"
)
SELECT t."id", v."title", NULL, 'Employee', NULL, NULL,
       v."required", v."requiresDocument", false, NULL, v."sortOrder", true, CURRENT_TIMESTAMP
FROM "LifecycleTemplate" t
JOIN (
  VALUES
    ('onboarding', 'Complete employee profile', true, false, 10),
    ('onboarding', 'Upload identity document', true, true, 20),
    ('onboarding', 'Review company policies', true, false, 30),
    ('onboarding', 'Confirm bank and payroll details', true, false, 40),
    ('offboarding', 'Confirm final working day', true, false, 10),
    ('offboarding', 'Return company assets', true, false, 20),
    ('offboarding', 'Upload exit clearance document', false, true, 30),
    ('offboarding', 'Complete exit feedback', false, false, 40)
) AS v("type", "title", "required", "requiresDocument", "sortOrder")
ON t."type" = v."type"
WHERE t."name" IN ('Default Onboarding Checklist', 'Default Offboarding Checklist')
  AND t."isDefault" = true
  AND t."isActive" = true;

UPDATE "LifecycleTask"
SET "assigneeType" = 'Employee',
    "assigneeRole" = NULL,
    "assigneeDepartment" = NULL,
    "requiresApproval" = false,
    "approvedAt" = NULL,
    "approvedById" = NULL,
    "status" = CASE
      WHEN "status" IN ('Completed', 'Approved', 'In Review') THEN 'Completed'
      ELSE 'Not Started'
    END,
    "completedAt" = CASE
      WHEN "status" IN ('Completed', 'Approved', 'In Review') THEN COALESCE("completedAt", "updatedAt", CURRENT_TIMESTAMP)
      ELSE NULL
    END;

UPDATE "LifecycleProcess"
SET "templateId" = defaults."id"
FROM "LifecycleTemplate" defaults
WHERE "LifecycleProcess"."type" = defaults."type"
  AND defaults."isDefault" = true
  AND defaults."isActive" = true
  AND defaults."name" IN ('Default Onboarding Checklist', 'Default Offboarding Checklist');

WITH process_status AS (
  SELECT
    p."id",
    CASE
      WHEN COUNT(t."id") FILTER (WHERE t."required" = true) = 0
        AND COUNT(t."id") FILTER (WHERE t."status" = 'Completed') = COUNT(t."id")
        AND COUNT(t."id") > 0 THEN 'Completed'
      WHEN COUNT(t."id") FILTER (WHERE t."required" = true) > 0
        AND COUNT(t."id") FILTER (WHERE t."required" = true AND t."status" = 'Completed') = COUNT(t."id") FILTER (WHERE t."required" = true) THEN 'Completed'
      WHEN COUNT(t."id") FILTER (WHERE t."status" = 'Completed') > 0 THEN 'In Progress'
      ELSE 'Not Started'
    END AS "nextStatus"
  FROM "LifecycleProcess" p
  LEFT JOIN "LifecycleTask" t ON t."processId" = p."id"
  WHERE p."type" IN ('onboarding', 'offboarding')
  GROUP BY p."id"
)
UPDATE "LifecycleProcess" p
SET "status" = process_status."nextStatus",
    "completedAt" = CASE WHEN process_status."nextStatus" = 'Completed' THEN COALESCE(p."completedAt", CURRENT_TIMESTAMP) ELSE NULL END
FROM process_status
WHERE p."id" = process_status."id";
