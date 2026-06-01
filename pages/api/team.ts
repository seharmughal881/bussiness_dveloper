import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { User as UiUser } from "@/lib/types";
import { auth } from "@/lib/auth";

const VALID_ROLES = new Set<Role>(["super_admin", "admin", "bd", "developer"]);

type UserRow = Prisma.UserGetPayload<{
  select: {
    id: true;
    name: true;
    email: true;
    role: true;
    team: true;
    avatarColor: true;
  };
}>;

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  team: true,
  avatarColor: true,
} satisfies Prisma.UserSelect;

function serializeUser(u: UserRow): UiUser {
  return {
    id: u.id,
    name: u.name ?? u.email,
    email: u.email,
    role: u.role,
    team: u.team ?? undefined,
    avatarColor: u.avatarColor ?? undefined,
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { role, id, me } = req.query;

    // ?me=true → return the demo session's user record. Fall back to the first
    // super_admin in the DB if the seeded id isn't present.
    if (me === "true") {
      const sessionId = session.user.id;
      let me_row =
        (await prisma.user.findUnique({
          where: { id: sessionId },
          select: USER_SELECT,
        })) ??
        (await prisma.user.findFirst({
          where: { role: "super_admin" },
          select: USER_SELECT,
          orderBy: { createdAt: "asc" },
        }));
      if (!me_row) return res.status(404).json({ error: "No current user available" });
      return res.status(200).json({ data: serializeUser(me_row) });
    }

    if (typeof id === "string") {
      const user = await prisma.user.findUnique({
        where: { id },
        select: USER_SELECT,
      });
      if (!user) return res.status(404).json({ error: "User not found" });
      return res.status(200).json({ data: serializeUser(user) });
    }

    const where: Prisma.UserWhereInput = {};
    if (typeof role === "string") {
      if (!VALID_ROLES.has(role as Role)) {
        return res.status(400).json({ error: `Unknown role: ${role}` });
      }
      where.role = role as Role;
    }

    const users = await prisma.user.findMany({
      where,
      select: USER_SELECT,
      orderBy: [{ role: "asc" }, { name: "asc" }],
    });

    return res
      .status(200)
      .json({ count: users.length, data: users.map(serializeUser) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    // eslint-disable-next-line no-console
    console.error("[api/team] error:", err);
    return res.status(500).json({ error: message });
  }
}
