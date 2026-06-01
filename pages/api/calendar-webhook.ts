/**
 * Google Calendar push-notification receiver.
 *
 * Wire-format reference:
 *   https://developers.google.com/calendar/api/guides/push
 *
 * Google delivers notifications by POSTing to this URL with an empty body and
 * a handful of `X-Goog-*` headers. We:
 *
 *   1. Authenticate the request by matching `X-Goog-Channel-Id` against our
 *      persisted CalendarWatch row, plus an optional shared secret
 *      (`X-Goog-Channel-Token`) when GOOGLE_CALENDAR_WEBHOOK_TOKEN is set.
 *   2. Respond 200 immediately — Google retries on 5xx, so a slow or failing
 *      handler turns into a notification storm.
 *   3. Kick off an incremental pull in the background using the persisted
 *      syncToken. The notification doesn't tell us *which* event changed —
 *      it only nudges us to pull.
 *
 * This endpoint must NOT require an authenticated user session: Google's
 * servers are the caller, not a browser.
 */
import type { NextApiRequest, NextApiResponse } from "next";
import {
  getActiveWatch,
  getWebhookToken,
  pullIncremental,
} from "@/lib/google-calendar";

export const config = {
  api: {
    // No body needed; skip the parser to make the handler resilient to whatever
    // Content-Type Google sends.
    bodyParser: false,
  },
};

function headerStr(req: NextApiRequest, name: string): string | null {
  const v = req.headers[name.toLowerCase()];
  if (Array.isArray(v)) return v[0] ?? null;
  return typeof v === "string" ? v : null;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const channelId = headerStr(req, "X-Goog-Channel-Id");
  const resourceId = headerStr(req, "X-Goog-Resource-Id");
  const resourceState = headerStr(req, "X-Goog-Resource-State");
  const channelToken = headerStr(req, "X-Goog-Channel-Token");
  const messageNumber = headerStr(req, "X-Goog-Message-Number");

  if (!channelId || !resourceId || !resourceState) {
    return res.status(400).end();
  }

  // Validate against our persisted subscription. Without a matching row the
  // request is either spoofed or a leftover from a previous deployment.
  const watch = await getActiveWatch();
  if (
    !watch ||
    watch.id !== channelId ||
    watch.resourceId !== resourceId
  ) {
    return res.status(404).end();
  }

  const expectedToken = getWebhookToken();
  if (expectedToken && channelToken !== expectedToken) {
    return res.status(403).end();
  }

  // ACK fast — pulling is best-effort and runs detached so Google never
  // retries this delivery on a slow pull.
  res.status(204).end();

  if (resourceState === "sync") {
    // Initial handshake right after events.watch returns. Nothing to pull.
    return;
  }

  // exists | not_exists — both mean "something changed; come and look"
  pullIncremental()
    .then((r) =>
      console.log(
        `[calendar-webhook] msg=${messageNumber} state=${resourceState} pulled=${r.pulled} skipped=${r.skipped}`,
      ),
    )
    .catch((err) =>
      console.warn(
        `[calendar-webhook] background pull failed msg=${messageNumber}:`,
        err,
      ),
    );
}
