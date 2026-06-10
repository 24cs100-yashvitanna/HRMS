CREATE TABLE "Meeting" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "meetingType" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "meetingLink" TEXT NOT NULL,
    "organizerId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Scheduled',
    "selectionSummary" JSONB NOT NULL DEFAULT '[]',
    "cancelledAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Meeting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MeetingParticipant" (
    "id" SERIAL NOT NULL,
    "meetingId" INTEGER NOT NULL,
    "employeeId" INTEGER NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'employee',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeetingParticipant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MeetingNotification" (
    "id" SERIAL NOT NULL,
    "meetingId" INTEGER NOT NULL,
    "recipientId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "informational" BOOLEAN NOT NULL DEFAULT false,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "readAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeetingNotification_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MeetingAuditLog" (
    "id" SERIAL NOT NULL,
    "meetingId" INTEGER NOT NULL,
    "actorId" INTEGER,
    "action" TEXT NOT NULL,
    "changes" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeetingAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Meeting_organizerId_startAt_idx" ON "Meeting"("organizerId", "startAt");
CREATE INDEX "Meeting_status_startAt_endAt_idx" ON "Meeting"("status", "startAt", "endAt");
CREATE UNIQUE INDEX "MeetingParticipant_meetingId_employeeId_key" ON "MeetingParticipant"("meetingId", "employeeId");
CREATE INDEX "MeetingParticipant_employeeId_meetingId_idx" ON "MeetingParticipant"("employeeId", "meetingId");
CREATE UNIQUE INDEX "MeetingNotification_meetingId_recipientId_eventKey_key" ON "MeetingNotification"("meetingId", "recipientId", "eventKey");
CREATE INDEX "MeetingNotification_recipientId_readAt_createdAt_idx" ON "MeetingNotification"("recipientId", "readAt", "createdAt");
CREATE INDEX "MeetingNotification_meetingId_type_idx" ON "MeetingNotification"("meetingId", "type");
CREATE INDEX "MeetingAuditLog_meetingId_createdAt_idx" ON "MeetingAuditLog"("meetingId", "createdAt");
CREATE INDEX "MeetingAuditLog_actorId_createdAt_idx" ON "MeetingAuditLog"("actorId", "createdAt");

ALTER TABLE "Meeting"
ADD CONSTRAINT "Meeting_organizerId_fkey"
FOREIGN KEY ("organizerId") REFERENCES "Employee"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MeetingParticipant"
ADD CONSTRAINT "MeetingParticipant_meetingId_fkey"
FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MeetingParticipant"
ADD CONSTRAINT "MeetingParticipant_employeeId_fkey"
FOREIGN KEY ("employeeId") REFERENCES "Employee"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MeetingNotification"
ADD CONSTRAINT "MeetingNotification_meetingId_fkey"
FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MeetingNotification"
ADD CONSTRAINT "MeetingNotification_recipientId_fkey"
FOREIGN KEY ("recipientId") REFERENCES "Employee"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MeetingAuditLog"
ADD CONSTRAINT "MeetingAuditLog_meetingId_fkey"
FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MeetingAuditLog"
ADD CONSTRAINT "MeetingAuditLog_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "Employee"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
