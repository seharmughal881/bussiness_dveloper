import type { NextApiRequest, NextApiResponse } from "next";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { activityTypeToDb, toActivityLog } from "@/lib/mappers";

const MAX_LIMIT = 500;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { user, type, limit = "50" } = req.query;
  const where: Prisma.ActivityLogWhereInput = {};
  if (typeof user === "string") where.userName = user;
  if (typeof type === "string") {
    const dbType = activityTypeToDb(type);
    if (!dbType) return res.status(400).json({ error: `Unknown activity type: ${type}` });
    where.type = dbType;
  }

  const take = Math.max(1, Math.min(MAX_LIMIT, parseInt(limit as string, 10) || 50));
  const rows = await prisma.activityLog.findMany({
    where,
    include: { user: { select: { id: true, name: true } } },
    orderBy: { at: "desc" },
    take,
  });
  const data = rows.map(toActivityLog);

  return res.status(200).json({ count: data.length, data });
}
