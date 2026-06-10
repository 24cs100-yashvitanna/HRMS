ALTER TABLE "LeaveRequest"
ADD COLUMN "pendingApproverId" INTEGER,
ADD COLUMN "approvalChain" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "currentApprovalIndex" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX "LeaveRequest_pendingApproverId_status_idx"
ON "LeaveRequest"("pendingApproverId", "status");

ALTER TABLE "LeaveRequest"
ADD CONSTRAINT "LeaveRequest_pendingApproverId_fkey"
FOREIGN KEY ("pendingApproverId") REFERENCES "Employee"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
