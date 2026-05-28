-- Lightweight announcement board with simple role visibility.
CREATE TABLE "Announcement" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Company',
    "priority" TEXT NOT NULL DEFAULT 'Medium',
    "visibility" TEXT NOT NULL DEFAULT 'all',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "authorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Announcement_visibility_isActive_createdAt_idx" ON "Announcement"("visibility", "isActive", "createdAt");

ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Announcement" ("title", "body", "category", "priority", "visibility", "pinned", "isActive", "authorId", "createdAt", "updatedAt")
SELECT 'Welcome to the HRMS announcement board',
       'Company and people updates will now be published here for employees based on visibility.',
       'Company',
       'High',
       'all',
       true,
       true,
       "id",
       CURRENT_TIMESTAMP,
       CURRENT_TIMESTAMP
FROM "Employee"
WHERE "email" = 'admin@futurrizon.co'
LIMIT 1;

INSERT INTO "Announcement" ("title", "body", "category", "priority", "visibility", "pinned", "isActive", "authorId", "createdAt", "updatedAt")
SELECT 'Payroll and leave records are live',
       'Payroll, leave, attendance, and employee records are connected to the HRMS backend. Please contact HR for corrections.',
       'HR',
       'Medium',
       'all',
       false,
       true,
       "id",
       CURRENT_TIMESTAMP,
       CURRENT_TIMESTAMP
FROM "Employee"
WHERE "email" = 'hr@futurrizon.co'
LIMIT 1;
