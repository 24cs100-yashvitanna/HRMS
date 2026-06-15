ALTER TABLE "Employee"
ADD COLUMN "lastWorkingDate" TIMESTAMP(3),
ADD COLUMN "exitDate" TIMESTAMP(3),
ADD COLUMN "exitReason" TEXT;

ALTER TABLE "PayrollItem"
ADD COLUMN "periodWorkingDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "employmentDays" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "employmentProrationDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "absenceDeduction" DECIMAL(12,2) NOT NULL DEFAULT 0;

UPDATE "PayrollItem"
SET
    "periodWorkingDays" = "workingDays",
    "employmentDays" = "workingDays";
