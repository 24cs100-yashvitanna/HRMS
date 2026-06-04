-- Generic employee lifecycle foundation for onboarding and offboarding.
CREATE TABLE "LifecycleTemplate" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LifecycleTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LifecycleTaskTemplate" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assigneeType" TEXT NOT NULL DEFAULT 'Employee',
    "assigneeRole" TEXT,
    "assigneeDepartment" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "requiresDocument" BOOLEAN NOT NULL DEFAULT false,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "dueDays" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LifecycleTaskTemplate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LifecycleProcess" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "templateId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'In Progress',
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "targetDate" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LifecycleProcess_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "LifecycleTask" (
    "id" SERIAL NOT NULL,
    "processId" INTEGER NOT NULL,
    "taskTemplateId" INTEGER,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assigneeType" TEXT NOT NULL DEFAULT 'Employee',
    "assigneeRole" TEXT,
    "assigneeDepartment" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "requiresDocument" BOOLEAN NOT NULL DEFAULT false,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "dueDate" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "completedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "approvedById" INTEGER,
    "documentName" TEXT,
    "documentUrl" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LifecycleTask_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "LifecycleTemplate_type_isActive_isDefault_idx" ON "LifecycleTemplate"("type", "isActive", "isDefault");
CREATE INDEX "LifecycleTaskTemplate_templateId_isActive_sortOrder_idx" ON "LifecycleTaskTemplate"("templateId", "isActive", "sortOrder");
CREATE INDEX "LifecycleProcess_employeeId_type_status_idx" ON "LifecycleProcess"("employeeId", "type", "status");
CREATE INDEX "LifecycleProcess_type_status_targetDate_idx" ON "LifecycleProcess"("type", "status", "targetDate");
CREATE INDEX "LifecycleTask_processId_status_idx" ON "LifecycleTask"("processId", "status");
CREATE INDEX "LifecycleTask_assigneeType_assigneeRole_assigneeDepartment_idx" ON "LifecycleTask"("assigneeType", "assigneeRole", "assigneeDepartment");
CREATE INDEX "LifecycleTask_dueDate_status_idx" ON "LifecycleTask"("dueDate", "status");

ALTER TABLE "LifecycleTaskTemplate" ADD CONSTRAINT "LifecycleTaskTemplate_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LifecycleTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LifecycleProcess" ADD CONSTRAINT "LifecycleProcess_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LifecycleProcess" ADD CONSTRAINT "LifecycleProcess_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "LifecycleTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LifecycleProcess" ADD CONSTRAINT "LifecycleProcess_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LifecycleTask" ADD CONSTRAINT "LifecycleTask_processId_fkey" FOREIGN KEY ("processId") REFERENCES "LifecycleProcess"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LifecycleTask" ADD CONSTRAINT "LifecycleTask_taskTemplateId_fkey" FOREIGN KEY ("taskTemplateId") REFERENCES "LifecycleTaskTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "LifecycleTask" ADD CONSTRAINT "LifecycleTask_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "LifecycleTemplate" ("name", "type", "description", "isDefault", "updatedAt")
VALUES
('Standard onboarding', 'onboarding', 'Default checklist for new employee onboarding.', true, CURRENT_TIMESTAMP),
('Standard offboarding', 'offboarding', 'Default checklist for employee exit and access closure.', true, CURRENT_TIMESTAMP);

INSERT INTO "LifecycleTaskTemplate" (
    "templateId", "title", "description", "assigneeType", "assigneeRole", "assigneeDepartment",
    "required", "requiresDocument", "requiresApproval", "dueDays", "sortOrder", "updatedAt"
)
SELECT t."id", v."title", v."description", v."assigneeType", v."assigneeRole", v."assigneeDepartment",
       v."required", v."requiresDocument", v."requiresApproval", v."dueDays", v."sortOrder", CURRENT_TIMESTAMP
FROM "LifecycleTemplate" t
JOIN (VALUES
  ('onboarding', 'Submit ID and address proof', 'Upload identity and address documentation.', 'Employee', NULL, NULL, true, true, true, 2, 1),
  ('onboarding', 'Complete tax forms', 'Submit tax and statutory declaration details.', 'Employee', NULL, NULL, true, true, true, 3, 2),
  ('onboarding', 'Bank account details for payroll', 'Provide salary disbursement account details.', 'Employee', NULL, NULL, true, true, true, 3, 3),
  ('onboarding', 'Acknowledge Code of Conduct', 'Confirm policy acknowledgement.', 'Employee', NULL, NULL, true, false, false, 5, 4),
  ('onboarding', 'IT setup and laptop assignment', 'Prepare device, email, and access.', 'Department', NULL, 'IT', true, false, false, 5, 5),
  ('onboarding', 'Schedule welcome 1:1', 'Manager introductory meeting.', 'Manager', NULL, NULL, false, false, false, 7, 6),
  ('offboarding', 'Submit resignation confirmation', 'Upload resignation or exit confirmation.', 'Employee', NULL, NULL, true, true, true, 1, 1),
  ('offboarding', 'Manager knowledge transfer sign-off', 'Confirm transition plan completion.', 'Manager', NULL, NULL, true, false, true, 7, 2),
  ('offboarding', 'Revoke system access', 'Disable accounts and application access.', 'Department', NULL, 'IT', true, false, true, 1, 3),
  ('offboarding', 'Asset return confirmation', 'Confirm laptop, ID card, and assets returned.', 'Department', NULL, 'IT', true, true, true, 3, 4),
  ('offboarding', 'Final settlement review', 'Validate final payroll and dues.', 'Department', NULL, 'Finance', true, true, true, 7, 5),
  ('offboarding', 'Exit interview', 'Conduct HR exit discussion.', 'Role', 'hr', NULL, false, false, false, 7, 6)
) AS v("type", "title", "description", "assigneeType", "assigneeRole", "assigneeDepartment", "required", "requiresDocument", "requiresApproval", "dueDays", "sortOrder")
ON t."type" = v."type";
