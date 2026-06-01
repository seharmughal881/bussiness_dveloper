-- Add Google Calendar two-way sync metadata, provider, attendees, updatedAt to Interview.
-- updatedAt is backfilled with NOW() for the 22 existing rows; the column itself stays NOT NULL.

ALTER TABLE "Interview"
  ADD COLUMN "updatedAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "provider"     TEXT,
  ADD COLUMN "externalId"   TEXT,
  ADD COLUMN "externalEtag" TEXT,
  ADD COLUMN "lastSyncedAt" TIMESTAMP(3),
  ADD COLUMN "attendees"    JSONB;

-- Drop the default once the backfill is done; Prisma's @updatedAt sets the value on every write.
ALTER TABLE "Interview" ALTER COLUMN "updatedAt" DROP DEFAULT;

CREATE UNIQUE INDEX "Interview_externalId_key" ON "Interview"("externalId");
