// Server-side authorization helpers for API routes.
//
// Pattern: each route calls `auth()` first to get the session, then passes
// it through one of the guards below. Guards write a 401/403 response and
// return null on failure; on success they return the validated session/user.
//
// Why these live in a separate file: `lib/auth.ts` owns session retrieval
// only. Authorization logic (role checks, ownership rules) is separate so it
// can be reused from every route without circular import risk.

import type { NextApiResponse } from "next";
import type { AppSession } from "@/lib/auth";

export type Role = AppSession["user"]["role"];

const ADMIN_ROLES: ReadonlyArray<Role> = ["super_admin", "admin"] as const;

/**
 * Confirms there's an authenticated session, otherwise writes 401 and
 * returns null. Use at the top of every protected handler.
 */
export function requireSession(
  session: AppSession | null,
  res: NextApiResponse,
): session is AppSession {
  if (!session?.user) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  return true;
}

/**
 * Restricts the request to one of the allowed roles. Returns false (and
 * writes 403) if the session role isn't permitted. The session is assumed
 * non-null — call `requireSession` first.
 */
export function requireRole(
  session: AppSession,
  res: NextApiResponse,
  allowed: ReadonlyArray<Role>,
): boolean {
  if (!allowed.includes(session.user.role)) {
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

/** True iff this session has admin-or-higher privilege. */
export function isAdmin(session: AppSession): boolean {
  return ADMIN_ROLES.includes(session.user.role);
}

/**
 * Per-row authorization: the session must either be admin/super_admin, or
 * the row's owner. Writes 403 and returns false on denial.
 *
 * `ownerId` is the row's owner field (e.g. `application.appliedById`,
 * `lead.assignedDevId`). Pass `null`/`undefined` for rows that have no
 * owner; those are admin-only by default.
 */
export function requireOwnerOrAdmin(
  session: AppSession,
  res: NextApiResponse,
  ownerId: string | null | undefined,
): boolean {
  if (isAdmin(session)) return true;
  if (ownerId && ownerId === session.user.id) return true;
  res.status(403).json({ error: "Forbidden" });
  return false;
}
