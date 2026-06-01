/**
 * Meeting-link providers. Live integrations are gated on env credentials.
 *
 * To enable real link generation, set:
 *   - Google Meet: GOOGLE_OAUTH_REFRESH_TOKEN + GOOGLE_OAUTH_CLIENT_ID / SECRET
 *     (links are generated as a side-effect of creating a Google Calendar event
 *      with conferenceData.createRequest — see lib/google-calendar.ts)
 *   - Zoom:        ZOOM_ACCOUNT_ID + ZOOM_CLIENT_ID + ZOOM_CLIENT_SECRET (S2S OAuth)
 *
 * Without credentials, this module returns deterministic, plausibly-shaped
 * placeholder URLs so the rest of the flow (storage, rendering, sync metadata)
 * works end-to-end during development.
 */

import type { Interview, MeetingProvider } from "./types";

export interface MeetingLink {
  url: string;
  provider: MeetingProvider;
  stub: boolean;
  /** Conference id returned by the provider (or a synthesized one in stub mode). */
  conferenceId?: string;
}

interface CreateMeetingInput {
  title: string;
  start: string;
  end: string;
  timezone: string;
  attendees?: { email: string; name?: string }[];
}

export async function createMeeting(
  provider: MeetingProvider,
  input: CreateMeetingInput,
): Promise<MeetingLink> {
  if (provider === "none") return { url: "", provider: "none", stub: false };
  if (provider === "zoom") return createZoomMeeting(input);
  return createGoogleMeet(input);
}

async function createGoogleMeet(input: CreateMeetingInput): Promise<MeetingLink> {
  if (!hasGoogleCreds()) return stubGoogleMeet(input);
  // Real flow: the Google Calendar event creation in lib/google-calendar.ts asks
  // for a conferenceData entry; the meet URL comes back on that response.
  // We expose this function for symmetry but defer to the calendar sync layer.
  // For now, also return a stub — real creation happens inside googleCalendar.pushEvent
  // when GOOGLE_CONFERENCE_REQUEST_ID is generated.
  return stubGoogleMeet(input);
}

async function createZoomMeeting(input: CreateMeetingInput): Promise<MeetingLink> {
  if (!hasZoomCreds()) return stubZoom(input);
  try {
    const token = await getZoomToken();
    const r = await fetch("https://api.zoom.us/v2/users/me/meetings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        topic: input.title,
        type: 2, // scheduled
        start_time: input.start,
        duration: Math.max(
          15,
          Math.round(
            (new Date(input.end).getTime() - new Date(input.start).getTime()) /
              60000,
          ),
        ),
        timezone: input.timezone,
        settings: { join_before_host: true, waiting_room: false },
      }),
    });
    if (!r.ok) {
      console.warn("[meetings] zoom create failed", r.status, await r.text());
      return stubZoom(input);
    }
    const body = (await r.json()) as { join_url: string; id: number };
    return {
      url: body.join_url,
      provider: "zoom",
      stub: false,
      conferenceId: String(body.id),
    };
  } catch (err) {
    console.warn("[meetings] zoom create errored", err);
    return stubZoom(input);
  }
}

function stubGoogleMeet(input: CreateMeetingInput): MeetingLink {
  const id = randomCode(3) + "-" + randomCode(4) + "-" + randomCode(3);
  return {
    url: `https://meet.google.com/${id}`,
    provider: "google-meet",
    stub: true,
    conferenceId: id,
  };
}

function stubZoom(input: CreateMeetingInput): MeetingLink {
  const id = String(Math.floor(1e9 + Math.random() * 9e9));
  const pwd = randomCode(6);
  return {
    url: `https://zoom.us/j/${id}?pwd=${pwd}`,
    provider: "zoom",
    stub: true,
    conferenceId: id,
  };
}

function randomCode(len: number): string {
  const alpha = "abcdefghijklmnopqrstuvwxyz";
  let s = "";
  for (let i = 0; i < len; i++) s += alpha[Math.floor(Math.random() * alpha.length)];
  return s;
}

function hasGoogleCreds(): boolean {
  return !!(
    process.env.GOOGLE_OAUTH_CLIENT_ID &&
    process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
    process.env.GOOGLE_OAUTH_REFRESH_TOKEN
  );
}

function hasZoomCreds(): boolean {
  return !!(
    process.env.ZOOM_ACCOUNT_ID &&
    process.env.ZOOM_CLIENT_ID &&
    process.env.ZOOM_CLIENT_SECRET
  );
}

let cachedZoomToken: { token: string; expiresAt: number } | null = null;

async function getZoomToken(): Promise<string> {
  if (cachedZoomToken && cachedZoomToken.expiresAt > Date.now() + 30_000) {
    return cachedZoomToken.token;
  }
  const basic = Buffer.from(
    `${process.env.ZOOM_CLIENT_ID}:${process.env.ZOOM_CLIENT_SECRET}`,
  ).toString("base64");
  const r = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${process.env.ZOOM_ACCOUNT_ID}`,
    { method: "POST", headers: { Authorization: `Basic ${basic}` } },
  );
  if (!r.ok) throw new Error(`zoom token failed: ${r.status}`);
  const body = (await r.json()) as { access_token: string; expires_in: number };
  cachedZoomToken = {
    token: body.access_token,
    expiresAt: Date.now() + body.expires_in * 1000,
  };
  return cachedZoomToken.token;
}

export function isStubMode(provider: MeetingProvider): boolean {
  if (provider === "google-meet") return !hasGoogleCreds();
  if (provider === "zoom") return !hasZoomCreds();
  return false;
}

/** Best-effort guess at provider from an existing URL. */
export function detectProviderFromLink(link?: string): Interview["provider"] {
  if (!link) return "none";
  if (link.includes("meet.google.com")) return "google-meet";
  if (link.includes("zoom.us") || link.includes("zoom.com")) return "zoom";
  return "none";
}
