/**
 * Calendar sync control plane.
 *
 *   GET                       - report current sync + watch state
 *   POST                      - run a full two-way sync (legacy entry point)
 *   POST  ?action=subscribe   - register an events.watch push subscription
 *   POST  ?action=unsubscribe - tear it down (channels.stop)
 */
import type { NextApiRequest, NextApiResponse } from "next";
import { auth } from "@/lib/auth";
import {
  getActiveWatch,
  isGoogleSyncEnabled,
  subscribeWatch,
  syncAll,
  unsubscribeWatch,
} from "@/lib/google-calendar";

function publicWebhookUrl(req: NextApiRequest): string | null {
  const fromEnv = process.env.GOOGLE_CALENDAR_WEBHOOK_URL;
  if (fromEnv) return fromEnv;
  // Fall back to the host header — only useful when the dev server is
  // already publicly reachable (e.g. behind ngrok). Google rejects http://.
  const proto = (req.headers["x-forwarded-proto"] as string) || "https";
  const host = req.headers.host;
  if (!host) return null;
  return `${proto}://${host}/api/calendar-webhook`;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse,
) {
  if (req.method === "GET") {
    // Allow the UI to read sync state without burning a session round-trip.
    const watch = await getActiveWatch();
    return res.status(200).json({
      enabled: isGoogleSyncEnabled(),
      watch: watch
        ? {
            id: watch.id,
            calendarId: watch.calendarId,
            expiration: watch.expiration.toISOString(),
            hasSyncToken: !!watch.syncToken,
            createdAt: watch.createdAt.toISOString(),
          }
        : null,
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Mutations require a session.
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  const action = typeof req.query.action === "string" ? req.query.action : "sync";

  try {
    if (action === "subscribe") {
      const webhookUrl = publicWebhookUrl(req);
      if (!webhookUrl) {
        return res.status(400).json({
          error:
            "Cannot derive webhook URL — set GOOGLE_CALENDAR_WEBHOOK_URL to your public HTTPS endpoint.",
        });
      }
      const watch = await subscribeWatch({
        webhookUrl,
        ttlSeconds: 7 * 24 * 3600, // 7 days, near Google's max
      });
      return res.status(200).json({
        ok: true,
        watch: {
          id: watch.id,
          calendarId: watch.calendarId,
          expiration: watch.expiration.toISOString(),
        },
      });
    }

    if (action === "unsubscribe") {
      const result = await unsubscribeWatch();
      return res.status(200).json({ ok: true, ...result });
    }

    // Default action: run full two-way sync (preserves the previous contract).
    const result = await syncAll();
    return res.status(200).json(result);
  } catch (err) {
    console.error(`[api/calendar-sync] ${action} error`, err);
    return res
      .status(500)
      .json({ error: err instanceof Error ? err.message : "sync failed" });
  }
}
