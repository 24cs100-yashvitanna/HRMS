-- Lightweight policy document metadata. No file storage in this MVP.
CREATE TABLE "PolicyDocument" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'HR',
    "version" TEXT NOT NULL DEFAULT 'v1.0',
    "size" TEXT NOT NULL DEFAULT 'Metadata',
    "mandatory" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PolicyDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PolicyDocument_category_isActive_updatedAt_idx" ON "PolicyDocument"("category", "isActive", "updatedAt");

ALTER TABLE "PolicyDocument" ADD CONSTRAINT "PolicyDocument_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "PolicyDocument" ("title", "category", "version", "size", "mandatory", "isActive", "updatedById", "createdAt", "updatedAt")
SELECT seed.title, seed.category, seed.version, seed.size, seed.mandatory, true, admin."id", seed.updated_at::timestamp, CURRENT_TIMESTAMP
FROM (
  VALUES
    ('Code of Conduct', 'HR', 'v3.2', '412 KB', true, '2026-01-05'),
    ('Leave Policy 2026', 'HR', 'v2.1', '286 KB', true, '2026-01-12'),
    ('Work-from-Home Guidelines', 'Operations', 'v1.4', '198 KB', false, '2025-11-20'),
    ('Information Security Policy', 'IT', 'v4.0', '604 KB', true, '2025-12-08'),
    ('Travel & Reimbursement', 'Finance', 'v2.0', '240 KB', false, '2025-10-14'),
    ('Anti-Harassment Policy', 'HR', 'v1.8', '164 KB', true, '2025-09-30'),
    ('Data Privacy & GDPR', 'Legal', 'v2.2', '528 KB', true, '2025-12-22')
) AS seed(title, category, version, size, mandatory, updated_at)
LEFT JOIN "Employee" admin ON admin."email" = 'admin@futurrizon.co';
