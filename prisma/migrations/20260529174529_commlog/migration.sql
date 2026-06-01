-- CommLog: lead conversation history (emails, LinkedIn DMs, calls, etc).
-- Empty table on first apply; no backfill required.

CREATE TYPE "CommChannel" AS ENUM ('Email', 'LinkedIn', 'Call', 'WhatsApp', 'SMS');
CREATE TYPE "CommDirection" AS ENUM ('outbound', 'inbound');

CREATE TABLE "CommLog" (
  "id"        TEXT           NOT NULL,
  "channel"   "CommChannel"  NOT NULL,
  "direction" "CommDirection" NOT NULL,
  "subject"   TEXT,
  "preview"   TEXT           NOT NULL,
  "by"        TEXT           NOT NULL,
  "at"        TIMESTAMP(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leadId"    TEXT           NOT NULL,

  CONSTRAINT "CommLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CommLog_leadId_fkey" FOREIGN KEY ("leadId")
    REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CommLog_leadId_idx" ON "CommLog"("leadId");
CREATE INDEX "CommLog_at_idx" ON "CommLog"("at");
