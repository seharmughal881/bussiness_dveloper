-- CalendarWatch: persistent state for Google Calendar events.watch subscriptions.
-- Empty table on first apply; no backfill required.

CREATE TABLE "CalendarWatch" (
  "id"         TEXT          NOT NULL,
  "calendarId" TEXT          NOT NULL,
  "resourceId" TEXT          NOT NULL,
  "expiration" TIMESTAMP(3)  NOT NULL,
  "syncToken"  TEXT,
  "createdAt"  TIMESTAMP(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3)  NOT NULL,

  CONSTRAINT "CalendarWatch_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CalendarWatch_calendarId_idx" ON "CalendarWatch"("calendarId");
