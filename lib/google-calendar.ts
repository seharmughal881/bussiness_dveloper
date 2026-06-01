/**
 * Google Calendar two-way sync.
 *
 * Real sync is gated on these env vars:
 *   GOOGLE_OAUTH_CLIENT_ID
 *   GOOGLE_OAUTH_CLIENT_SECRET
 *   GOOGLE_OAUTH_REFRESH_TOKEN   (long-lived, obtained out-of-band via the OAuth consent flow)
 *   GOOGLE_CALENDAR_ID           (defaults to "primary")
 *
 * Without them this module returns a no-op result so the rest of the app keeps
 * working in development. The wire shapes match the real Google Calendar v3 API
 * so swapping in credentials does the right thing.
 *
 * Reference: https://developers.google.com/calendar/api/v3/reference/events
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { INTERVIEW_INCLUDE, serializeInterview } from "./interviews";
import type { Interview, EventAttendee } from "./types";

type InterviewRow = Prisma.InterviewGetPayload<{ include: typeof INTERVIEW_INCLUDE }>;

const CAL_ID = () => process.env.GOOGLE_CALENDAR_ID || "primary";
const API_BASE = "https://www.googleapis.com/calendar/v3";

export interface SyncResult {
  enabled: boolean;
  pulled: number;
  pushed: number;
  skipped: number;
  errors: string[];
  ranAt: string;
}

export function isGoogleSyncEnabled(): boolean {
  return !!(
    process.env.GOOGLE_OAUTH_CLIENT_ID &&
    process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
    process.env.GOOGLE_OAUTH_REFRESH_TOKEN
  );
}

let cachedAccess: { token: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (cachedAccess && cachedAccess.expiresAt > Date.now() + 30_000) {
    return cachedAccess.token;
  }
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
    client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!,
    refresh_token: process.env.GOOGLE_OAUTH_REFRESH_TOKEN!,
    grant_type: "refresh_token",
  });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  if (!r.ok) throw new Error(`google oauth refresh failed: ${r.status}`);
  const body = (await r.json()) as { access_token: string; expires_in: number };
  cachedAccess = {
    token: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
  };
  return cachedAccess.token;
}

interface GCalEvent {
  id: string;
  etag?: string;
  status?: "confirmed" | "tentative" | "cancelled";
  summary?: string;
  description?: string;
  location?: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  attendees?: { email: string; displayName?: string; responseStatus?: string }[];
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: { entryPointType: string; uri: string }[];
    conferenceId?: string;
  };
  updated?: string;
}

function eventToGCal(event: Interview, includeConference: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    summary: event.title,
    description: [
      event.notes,
      `Profile: ${event.profileName}`,
      `Developer: ${event.developer}`,
      `Type: ${event.type} · Round ${event.round}`,
    ]
      .filter(Boolean)
      .join("\n\n"),
    start: { dateTime: event.start, timeZone: event.timezone },
    end: { dateTime: event.end, timeZone: event.timezone },
    attendees: (event.attendees ?? []).map((a) => ({
      email: a.email,
      displayName: a.name,
      responseStatus:
        a.response === "accepted"
          ? "accepted"
          : a.response === "declined"
          ? "declined"
          : a.response === "tentative"
          ? "tentative"
          : "needsAction",
    })),
    status: event.status === "Cancelled" ? "cancelled" : "confirmed",
  };
  if (includeConference && event.provider === "google-meet") {
    body.conferenceData = {
      createRequest: {
        requestId: `req-${event.id}-${Date.now()}`,
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    };
  }
  return body;
}

function meetLinkFromGCal(gc: GCalEvent): string | null {
  return (
    gc.hangoutLink ??
    gc.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri ??
    null
  );
}

function attendeesFromGCal(gc: GCalEvent): EventAttendee[] {
  return (gc.attendees ?? []).map((a) => ({
    email: a.email,
    name: a.displayName,
    response:
      a.responseStatus === "accepted"
        ? "accepted"
        : a.responseStatus === "declined"
        ? "declined"
        : a.responseStatus === "tentative"
        ? "tentative"
        : "pending",
  }));
}

/**
 * Push a local Interview to Google Calendar and persist returned sync metadata.
 * Returns the refreshed Prisma row, or null when sync is disabled.
 */
export async function pushEvent(row: InterviewRow): Promise<InterviewRow | null> {
  if (!isGoogleSyncEnabled()) return null;
  const ui = serializeInterview(row);
  const wantsConference = ui.provider === "google-meet" && !ui.meetingLink;
  const token = await getAccessToken();
  const isUpdate = !!row.externalId;
  const url = isUpdate
    ? `${API_BASE}/calendars/${encodeURIComponent(CAL_ID())}/events/${row.externalId}?conferenceDataVersion=1`
    : `${API_BASE}/calendars/${encodeURIComponent(CAL_ID())}/events?conferenceDataVersion=1`;
  const r = await fetch(url, {
    method: isUpdate ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(row.externalEtag && isUpdate ? { "If-Match": row.externalEtag } : {}),
    },
    body: JSON.stringify(eventToGCal(ui, wantsConference)),
  });
  if (!r.ok) throw new Error(`google push failed: ${r.status} ${await r.text()}`);
  const gc = (await r.json()) as GCalEvent;
  const meetLink = meetLinkFromGCal(gc);

  return prisma.interview.update({
    where: { id: row.id },
    include: INTERVIEW_INCLUDE,
    data: {
      externalId: gc.id,
      externalEtag: gc.etag,
      lastSyncedAt: new Date(),
      ...(meetLink
        ? { meetingLink: meetLink, provider: "google-meet" as const }
        : {}),
    },
  });
}

/**
 * Delete the remote Google Calendar event matching `externalId`.
 * No-op when sync is disabled or the interview was never synced.
 */
export async function deleteRemote(externalId: string | null | undefined): Promise<void> {
  if (!isGoogleSyncEnabled() || !externalId) return;
  const token = await getAccessToken();
  const r = await fetch(
    `${API_BASE}/calendars/${encodeURIComponent(CAL_ID())}/events/${externalId}`,
    { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
  );
  if (!r.ok && r.status !== 410) {
    throw new Error(`google delete failed: ${r.status}`);
  }
}

/**
 * Apply a single Google Calendar event change to the local Interview row.
 * Returns "pulled" when the row was found and updated, "skipped" when we
 * don't have a matching local interview (Interview.profileId is required so
 * we can't create blind from a remote-only event).
 */
async function applyRemoteEvent(gc: GCalEvent): Promise<"pulled" | "skipped"> {
  const existing = await prisma.interview.findUnique({
    where: { externalId: gc.id },
    select: { id: true },
  });
  if (!existing) return "skipped";

  const meetLink = meetLinkFromGCal(gc);
  await prisma.interview.update({
    where: { id: existing.id },
    data: {
      title: gc.summary ?? undefined,
      start: gc.start?.dateTime ? new Date(gc.start.dateTime) : undefined,
      end: gc.end?.dateTime ? new Date(gc.end.dateTime) : undefined,
      timezone: gc.start?.timeZone ?? undefined,
      status: gc.status === "cancelled" ? "Cancelled" : undefined,
      notes: gc.description ?? undefined,
      meetingLink: meetLink ?? undefined,
      provider:
        meetLink && meetLink.includes("meet.google.com") ? "google-meet" : undefined,
      attendees: attendeesFromGCal(gc) as unknown as Prisma.InputJsonValue,
      externalEtag: gc.etag,
      lastSyncedAt: new Date(),
    },
  });
  return "pulled";
}

interface PullPage {
  items: GCalEvent[];
  nextPageToken?: string;
  nextSyncToken?: string;
}

/**
 * Fetch one page of events. When `syncToken` is provided this is an
 * incremental pull (only changes since the token was issued). Otherwise it's
 * a windowed full pull (-30d..+90d). A 410 GONE response means the syncToken
 * has expired — caller must drop it and retry without.
 */
async function fetchEventsPage(opts: {
  syncToken?: string;
  pageToken?: string;
}): Promise<PullPage | "sync-token-expired"> {
  const token = await getAccessToken();
  const params = new URLSearchParams({ singleEvents: "true", maxResults: "250" });
  if (opts.syncToken) {
    params.set("syncToken", opts.syncToken);
  } else {
    params.set("timeMin", new Date(Date.now() - 30 * 86400_000).toISOString());
    params.set("timeMax", new Date(Date.now() + 90 * 86400_000).toISOString());
    // orderBy is only valid without syncToken
    params.set("orderBy", "startTime");
  }
  if (opts.pageToken) params.set("pageToken", opts.pageToken);

  const r = await fetch(
    `${API_BASE}/calendars/${encodeURIComponent(CAL_ID())}/events?${params}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (r.status === 410) return "sync-token-expired";
  if (!r.ok) throw new Error(`google pull failed: ${r.status} ${await r.text()}`);
  const body = (await r.json()) as {
    items?: GCalEvent[];
    nextPageToken?: string;
    nextSyncToken?: string;
  };
  return {
    items: body.items ?? [],
    nextPageToken: body.nextPageToken,
    nextSyncToken: body.nextSyncToken,
  };
}

/**
 * Run a complete pull cycle, paging until we reach a `nextSyncToken` (which
 * Google only emits on the last page). If the persisted syncToken has
 * expired we transparently fall back to a full window pull.
 */
async function pullWithToken(): Promise<{
  pulled: number;
  skipped: number;
  nextSyncToken?: string;
}> {
  let watch = await getActiveWatch();
  let useToken: string | undefined = watch?.syncToken ?? undefined;
  let pulled = 0;
  let skipped = 0;
  let nextSyncToken: string | undefined;
  let pageToken: string | undefined;

  // Paging loop: keep going until we get a final nextSyncToken.
  // We re-enter the loop with no syncToken if Google says it expired.
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const page = await fetchEventsPage({ syncToken: useToken, pageToken });
    if (page === "sync-token-expired") {
      // Drop the stale token and start over with a windowed full pull.
      useToken = undefined;
      pageToken = undefined;
      pulled = 0;
      skipped = 0;
      // Clear from DB so a subsequent crash doesn't reuse it.
      if (watch) {
        await prisma.calendarWatch.update({
          where: { id: watch.id },
          data: { syncToken: null },
        });
        watch = { ...watch, syncToken: null };
      }
      continue;
    }
    for (const gc of page.items) {
      const outcome = await applyRemoteEvent(gc);
      if (outcome === "pulled") pulled++;
      else skipped++;
    }
    if (page.nextPageToken) {
      pageToken = page.nextPageToken;
      continue;
    }
    nextSyncToken = page.nextSyncToken;
    break;
  }

  if (watch && nextSyncToken) {
    await prisma.calendarWatch.update({
      where: { id: watch.id },
      data: { syncToken: nextSyncToken },
    });
  }

  return { pulled, skipped, nextSyncToken };
}

export async function syncAll(): Promise<SyncResult> {
  const result: SyncResult = {
    enabled: isGoogleSyncEnabled(),
    pulled: 0,
    pushed: 0,
    skipped: 0,
    errors: [],
    ranAt: new Date().toISOString(),
  };
  if (!result.enabled) return result;

  try {
    const pull = await pullWithToken();
    result.pulled = pull.pulled;
    result.skipped = pull.skipped;

    // Push: any local event without an externalId, still Scheduled.
    const locals = await prisma.interview.findMany({
      where: { externalId: null, status: { not: "Cancelled" } },
      include: INTERVIEW_INCLUDE,
    });
    for (const local of locals) {
      try {
        await pushEvent(local);
        result.pushed++;
      } catch (err) {
        result.errors.push(`push ${local.id}: ${(err as Error).message}`);
      }
    }
  } catch (err) {
    result.errors.push((err as Error).message);
  }

  return result;
}

/**
 * Pull-only: triggered by the calendar-webhook when Google notifies us of a
 * change. Cheaper than syncAll because it skips the push leg entirely.
 */
export async function pullIncremental(): Promise<{
  pulled: number;
  skipped: number;
}> {
  if (!isGoogleSyncEnabled()) return { pulled: 0, skipped: 0 };
  const { pulled, skipped } = await pullWithToken();
  return { pulled, skipped };
}

// ---------------------------------------------------------------------------
// Push notifications (events.watch)
// ---------------------------------------------------------------------------

interface GoogleWatchResponse {
  kind?: string;
  id: string;
  resourceId: string;
  resourceUri?: string;
  expiration?: string; // unix-millis as string
}

export function getWebhookToken(): string | null {
  return process.env.GOOGLE_CALENDAR_WEBHOOK_TOKEN || null;
}

/**
 * Find the single active watch for the configured calendar (if any). We
 * model the table to support multiple subscriptions but the API today
 * subscribes to one calendar (`CAL_ID`).
 */
export async function getActiveWatch() {
  return prisma.calendarWatch.findFirst({
    where: { calendarId: CAL_ID() },
    orderBy: { expiration: "desc" },
  });
}

/**
 * Register a Google Calendar events.watch subscription. The receiving
 * endpoint must be the publicly reachable URL of /api/calendar-webhook
 * (HTTPS). Returns the persisted CalendarWatch row.
 */
export async function subscribeWatch(opts: {
  webhookUrl: string;
  ttlSeconds?: number;
}) {
  if (!isGoogleSyncEnabled()) {
    throw new Error("Google Calendar sync is not configured");
  }
  if (!/^https:\/\//.test(opts.webhookUrl)) {
    throw new Error("webhookUrl must be HTTPS");
  }
  const token = await getAccessToken();
  const channelId = crypto.randomUUID();
  const body: Record<string, unknown> = {
    id: channelId,
    type: "web_hook",
    address: opts.webhookUrl,
  };
  if (opts.ttlSeconds) body.params = { ttl: String(opts.ttlSeconds) };
  const webhookToken = getWebhookToken();
  if (webhookToken) body.token = webhookToken;

  const r = await fetch(
    `${API_BASE}/calendars/${encodeURIComponent(CAL_ID())}/events/watch`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
  if (!r.ok) {
    throw new Error(`google watch failed: ${r.status} ${await r.text()}`);
  }
  const gw = (await r.json()) as GoogleWatchResponse;

  // Replace any prior watch for this calendar so we don't pile up
  // subscriptions (and so the webhook handler's id lookup is unambiguous).
  await prisma.calendarWatch.deleteMany({ where: { calendarId: CAL_ID() } });
  return prisma.calendarWatch.create({
    data: {
      id: gw.id,
      calendarId: CAL_ID(),
      resourceId: gw.resourceId,
      expiration: gw.expiration ? new Date(Number(gw.expiration)) : new Date(0),
    },
  });
}

/**
 * Stop the active watch (channels.stop). Removes the local row even if the
 * remote call fails — a stale Google subscription will time out on its own.
 */
export async function unsubscribeWatch(): Promise<{ stopped: boolean }> {
  const watch = await getActiveWatch();
  if (!watch) return { stopped: false };

  if (isGoogleSyncEnabled()) {
    try {
      const token = await getAccessToken();
      const r = await fetch(`${API_BASE}/channels/stop`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: watch.id, resourceId: watch.resourceId }),
      });
      if (!r.ok && r.status !== 404) {
        // Log but don't throw — we still want to drop the local row.
        console.warn(
          `[google-calendar] channels.stop ${r.status}: ${await r.text()}`,
        );
      }
    } catch (err) {
      console.warn("[google-calendar] channels.stop failed", err);
    }
  }

  await prisma.calendarWatch.delete({ where: { id: watch.id } });
  return { stopped: true };
}
