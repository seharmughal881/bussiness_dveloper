// Auth gateway.
//
// Delegates to NextAuth v5 (Credentials + Google) backed by the Prisma adapter.
// NextAuth is loaded lazily inside `getNextAuth()` so a module-resolution
// failure (e.g. an incompatible next-auth + Next.js combo) doesn't crash every
// route at import time. When NextAuth is unavailable or the request has no
// valid session, `auth()` returns null and callers MUST return 401. There is
// no demo fallback: pages and API routes are actually gated.

import type { NextApiRequest, NextApiResponse } from "next";
import type {
  GetServerSidePropsContext,
  PreviewData,
} from "next";
import type { ParsedUrlQuery } from "querystring";

type Role = "super_admin" | "admin" | "bd" | "developer";

// Same shape NextAuth's `Session` produces. Kept as a local type so the rest
// of the codebase doesn't have to import `next-auth/types` directly (and so
// `auth.ts` stays the single point of truth for the session contract).
export interface AppSession {
  user: {
    id: string;
    email: string;
    name: string;
    role: Role;
    image?: string;
  };
  expires: string;
}

/** @deprecated Renamed to AppSession — the demo fallback has been removed. */
export type DemoSession = AppSession;

type AuthArg =
  | NextApiRequest
  | GetServerSidePropsContext<ParsedUrlQuery, PreviewData>
  | undefined;

// Try to lazy-load the real NextAuth handlers exactly once. If it throws
// (e.g. an incompatible next-auth + Next.js combo), every call site that
// depends on the handle gets `null` back and returns 401 — there is no fake
// session.
type NextAuthHandle = {
  auth: (req?: unknown, res?: unknown) => Promise<AppSession | null>;
  signIn: (provider?: string, opts?: unknown) => Promise<unknown>;
  signOut: (opts?: unknown) => Promise<unknown>;
  handlers: { GET: (req: Request) => Promise<Response>; POST: (req: Request) => Promise<Response> };
};

let nextAuthHandle: NextAuthHandle | null | undefined;
async function getNextAuth(): Promise<NextAuthHandle | null> {
  if (nextAuthHandle !== undefined) return nextAuthHandle;
  try {
    // Build the real config inline so any import failure is contained here.
    const [{ default: NextAuth }, { default: Credentials }, { default: Google }, { PrismaAdapter }, bcrypt, { z }, { prisma }] = await Promise.all([
      import("next-auth"),
      import("next-auth/providers/credentials"),
      import("next-auth/providers/google"),
      import("@auth/prisma-adapter"),
      import("bcryptjs"),
      import("zod"),
      import("@/lib/prisma"),
    ]);
    const credentialsSchema = z.object({
      email: z.string().email(),
      password: z.string().min(6),
    });
    const handle = NextAuth({
      adapter: PrismaAdapter(prisma),
      session: { strategy: "jwt" },
      pages: { signIn: "/login" },
      providers: [
        Google,
        Credentials({
          name: "Email and password",
          credentials: {
            email: { label: "Email", type: "email" },
            password: { label: "Password", type: "password" },
          },
          async authorize(raw: unknown) {
            const parsed = credentialsSchema.safeParse(raw);
            if (!parsed.success) return null;
            const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
            if (!user?.passwordHash) return null;
            const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
            if (!ok) return null;
            return { id: user.id, email: user.email, name: user.name ?? undefined, image: user.image ?? undefined, role: user.role };
          },
        }),
      ],
      callbacks: {
        // JWT strategy: stamp id/role onto the token at sign-in so the session
        // can read them later. `user` is only present on the sign-in tick.
        // Param types are intentionally loose: NextAuth v5's callback signatures
        // (`Session`, `JWT`, `AdapterUser`) are imported lazily inside this
        // function so we can't reference them statically without breaking the
        // dynamic-import fallback path.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async jwt({ token, user }: any) {
          if (user) {
            if (user.id) token.id = user.id;
            if (user.role) token.role = user.role;
          }
          return token;
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        async session({ session, token }: any) {
          if (session?.user) {
            if (typeof token?.id === "string") session.user.id = token.id;
            if (typeof token?.role === "string") session.user.role = token.role;
          }
          return session;
        },
      },
    });
    nextAuthHandle = handle as unknown as NextAuthHandle;
    return nextAuthHandle;
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[lib/auth] NextAuth unavailable — auth calls will return null (401):", err instanceof Error ? err.message : err);
    nextAuthHandle = null;
    return null;
  }
}

// An unavailable NextAuth or a missing session means "not authenticated".
// Callers (API handlers, withAuth) must return 401 / redirect to /login.
export async function auth(
  reqOrCtx?: AuthArg,
  res?: NextApiResponse,
): Promise<AppSession | null> {
  const handle = await getNextAuth();
  if (!handle) return null;
  try {
    return (await handle.auth(reqOrCtx, res)) ?? null;
  } catch {
    return null;
  }
}

export async function signIn(provider?: string, opts?: unknown) {
  const handle = await getNextAuth();
  if (!handle) return { ok: true };
  return handle.signIn(provider, opts);
}

export async function signOut(opts?: unknown) {
  const handle = await getNextAuth();
  if (!handle) return { ok: true };
  return handle.signOut(opts);
}

// Lazy proxy for `handlers` so the `/api/auth/[...nextauth]` route never
// crashes at import time even if NextAuth itself fails to load. When it does
// fail, the auth route returns 503 — never a fake session.
const authUnavailable = () =>
  new Response(JSON.stringify({ error: "Auth unavailable" }), {
    status: 503,
    headers: { "Content-Type": "application/json" },
  });

export const handlers = {
  GET: async (req: Request) => {
    const handle = await getNextAuth();
    if (!handle) return authUnavailable();
    return handle.handlers.GET(req);
  },
  POST: async (req: Request) => {
    const handle = await getNextAuth();
    if (!handle) return authUnavailable();
    return handle.handlers.POST(req);
  },
};
