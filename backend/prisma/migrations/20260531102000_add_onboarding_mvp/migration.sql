-- Lightweight onboarding MVP: reusable checklist tasks and per-employee progress.
CREATE TABLE "OnboardingTask" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "owner" TEXT NOT NULL DEFAULT 'Employee',
    "required" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EmployeeOnboardingTask" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "taskId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "completedAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "verifiedById" INTEGER,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeOnboardingTask_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OnboardingTask_code_key" ON "OnboardingTask"("code");
CREATE INDEX "OnboardingTask_isActive_sortOrder_idx" ON "OnboardingTask"("isActive", "sortOrder");
CREATE UNIQUE INDEX "EmployeeOnboardingTask_employeeId_taskId_key" ON "EmployeeOnboardingTask"("employeeId", "taskId");
CREATE INDEX "EmployeeOnboardingTask_employeeId_status_idx" ON "EmployeeOnboardingTask"("employeeId", "status");

ALTER TABLE "EmployeeOnboardingTask" ADD CONSTRAINT "EmployeeOnboardingTask_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EmployeeOnboardingTask" ADD CONSTRAINT "EmployeeOnboardingTask_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "OnboardingTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "OnboardingTask" ("code", "label", "owner", "required", "sortOrder", "updatedAt") VALUES
('T1', 'Submit ID & address proof', 'Employee', true, 1, CURRENT_TIMESTAMP),
('T2', 'Sign offer letter', 'Employee', true, 2, CURRENT_TIMESTAMP),
('T3', 'Complete tax forms', 'Employee', true, 3, CURRENT_TIMESTAMP),
('T4', 'Bank account details for payroll', 'Employee', true, 4, CURRENT_TIMESTAMP),
('T5', 'Emergency contact information', 'Employee', true, 5, CURRENT_TIMESTAMP),
('T6', 'Acknowledge Code of Conduct', 'Employee', true, 6, CURRENT_TIMESTAMP),
('T7', 'Acknowledge Information Security Policy', 'Employee', true, 7, CURRENT_TIMESTAMP),
('T8', 'Complete IT setup & laptop assignment', 'IT', true, 8, CURRENT_TIMESTAMP),
('T9', 'Schedule welcome 1:1 with manager', 'Manager', false, 9, CURRENT_TIMESTAMP),
('T10', 'Add to team Slack & calendar', 'Manager', false, 10, CURRENT_TIMESTAMP);
