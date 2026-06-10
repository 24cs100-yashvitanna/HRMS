CREATE TABLE "EmployeeCompensation" (
    "id" SERIAL NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "annualSalary" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeCompensation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EmployeeCompensation_employeeId_effectiveFrom_key"
ON "EmployeeCompensation"("employeeId", "effectiveFrom");

CREATE INDEX "EmployeeCompensation_employeeId_effectiveFrom_effectiveTo_idx"
ON "EmployeeCompensation"("employeeId", "effectiveFrom", "effectiveTo");

ALTER TABLE "EmployeeCompensation"
ADD CONSTRAINT "EmployeeCompensation_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "EmployeeCompensation" (
    "employeeId",
    "annualSalary",
    "currency",
    "effectiveFrom",
    "updatedAt"
)
SELECT
    e."id",
    COALESCE((p."basicSalary" + p."allowance") * 12, 0),
    'INR',
    COALESCE(e."joiningDate", e."createdAt", CURRENT_TIMESTAMP),
    CURRENT_TIMESTAMP
FROM "Employee" e
LEFT JOIN "PayrollProfile" p ON p."employeeId" = e."id"
WHERE NOT EXISTS (
    SELECT 1
    FROM "EmployeeCompensation" c
    WHERE c."employeeId" = e."id"
);

ALTER TABLE "PayrollItem"
ADD COLUMN "annualSalary" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN "monthlySalary" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "workingDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "paidLeaveDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "unpaidLeaveDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "absentDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "payableDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "lopDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "lopDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0;

UPDATE "PayrollItem"
SET
    "annualSalary" = "grossPay" * 12,
    "monthlySalary" = "grossPay";
