import type { NextApiRequest, NextApiResponse } from "next";
import { Readable } from "node:stream";
import { handlers } from "@/lib/auth";

// NextAuth v5 ships Web-Fetch handlers (App Router style). Next.js 16 + Turbopack
// currently can't compile `app/api/auth/[...nextauth]/route.ts` (missing vendored
// app-route context module), so we adapt the same handlers for the Pages router
// here: NextApiRequest → standard Request → handlers.GET/POST → write Response back.
// bodyParser is disabled so the original body is forwarded unmodified.
export const config = { api: { bodyParser: false } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const method = (req.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }

  const url = buildAbsoluteURL(req);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) for (const item of v) headers.append(k, item);
    else headers.append(k, v);
  }

  const init: RequestInit & { duplex?: "half" } = { method, headers };
  if (method === "POST") {
    init.body = Readable.toWeb(req) as ReadableStream<Uint8Array>;
    init.duplex = "half";
  }

  const webReq = new Request(url, init);
  // Cast: handlers.GET / POST are typed as (NextRequest) but accept any Web Request at runtime.
  const fn: (req: Request) => Promise<Response> =
    method === "GET" ? (handlers.GET as unknown as (req: Request) => Promise<Response>) : (handlers.POST as unknown as (req: Request) => Promise<Response>);
  const webRes = await fn(webReq);

  res.status(webRes.status);
  // Replay headers — Set-Cookie can repeat, so iterate raw header pairs.
  const cookies: string[] = [];
  webRes.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") cookies.push(value);
    else res.setHeader(key, value);
  });
  // Newer fetch impls expose getSetCookie() which preserves multi-values.
  const getSetCookie = (webRes.headers as Headers & {
    getSetCookie?: () => string[];
  }).getSetCookie;
  if (typeof getSetCookie === "function") {
    const all = getSetCookie.call(webRes.headers);
    if (all.length > 0) res.setHeader("Set-Cookie", all);
  } else if (cookies.length > 0) {
    res.setHeader("Set-Cookie", cookies);
  }

  if (!webRes.body) {
    return res.end();
  }
  const reader = webRes.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    res.write(value);
  }
  res.end();
}

function buildAbsoluteURL(req: NextApiRequest): string {
  const host = req.headers.host ?? "localhost";
  const proto =
    (req.headers["x-forwarded-proto"] as string | undefined) ??
    (host.startsWith("localhost") ? "http" : "https");
  const path = req.url ?? "/";
  return `${proto}://${host}${path}`;
}
