ALTER TABLE "PolicyDocument"
ADD COLUMN "status" TEXT NOT NULL DEFAULT 'Active',
ADD COLUMN "originalFileName" TEXT,
ADD COLUMN "storedFileName" TEXT,
ADD COLUMN "mimeType" TEXT,
ADD COLUMN "fileSize" INTEGER,
ADD COLUMN "storagePath" TEXT,
ADD COLUMN "checksum" TEXT;

DROP INDEX IF EXISTS "PolicyDocument_category_isActive_updatedAt_idx";

CREATE INDEX "PolicyDocument_category_isActive_status_updatedAt_idx"
ON "PolicyDocument"("category", "isActive", "status", "updatedAt");
