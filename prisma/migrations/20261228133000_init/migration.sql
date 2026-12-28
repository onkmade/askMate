-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

CREATE TYPE "CommitmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED', 'POSTPONED', 'ABANDONED');
CREATE TYPE "CheckInStatus" AS ENUM ('PENDING', 'RESPONDED', 'MISSED');
CREATE TYPE "CheckInResponseType" AS ENUM ('STILL_WORKING', 'NEED_BREAK', 'DISTRACTED', 'COMPLETED', 'CHANGED_PLANS', 'DEADLINE_COMPLETED', 'DEADLINE_POSTPONED', 'DEADLINE_ABANDONED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL,
  "discordId" TEXT NOT NULL,
  "username" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Commitment" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "task" TEXT NOT NULL,
  "duration" TEXT NOT NULL,
  "intervalMinutes" INTEGER NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deadlineAt" TIMESTAMP(3) NOT NULL,
  "nextCheckInAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "status" "CommitmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "discordChannelId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Commitment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CheckIn" (
  "id" TEXT NOT NULL,
  "commitmentId" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "sentAt" TIMESTAMP(3),
  "respondedAt" TIMESTAMP(3),
  "status" "CheckInStatus" NOT NULL DEFAULT 'PENDING',
  "followUpSentAt" TIMESTAMP(3),
  "messageId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CheckIn_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CheckInResponse" (
  "id" TEXT NOT NULL,
  "checkInId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "type" "CheckInResponseType" NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CheckInResponse_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_discordId_key" ON "User"("discordId");
CREATE INDEX "Commitment_status_nextCheckInAt_idx" ON "Commitment"("status", "nextCheckInAt");
CREATE INDEX "Commitment_userId_status_idx" ON "Commitment"("userId", "status");
CREATE INDEX "CheckIn_status_scheduledAt_idx" ON "CheckIn"("status", "scheduledAt");
CREATE UNIQUE INDEX "CheckIn_commitmentId_scheduledAt_key" ON "CheckIn"("commitmentId", "scheduledAt");
CREATE INDEX "CheckInResponse_userId_type_createdAt_idx" ON "CheckInResponse"("userId", "type", "createdAt");

ALTER TABLE "Commitment" ADD CONSTRAINT "Commitment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CheckIn" ADD CONSTRAINT "CheckIn_commitmentId_fkey" FOREIGN KEY ("commitmentId") REFERENCES "Commitment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CheckInResponse" ADD CONSTRAINT "CheckInResponse_checkInId_fkey" FOREIGN KEY ("checkInId") REFERENCES "CheckIn"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CheckInResponse" ADD CONSTRAINT "CheckInResponse_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
