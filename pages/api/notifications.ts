import type { NextApiRequest, NextApiResponse } from "next";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { notificationTypeToDb, toNotification } from "@/lib/mappers";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  if (req.method === "PATCH") {
    return handleMarkRead(req, res, session.user.id);
  }
  if (req.method === "DELETE") {
    return handleDelete(req, res, session.user.id);
  }
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET, PATCH, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }
  return handleList(req, res, session.user.id);
}

async function handleDelete(req: NextApiRequest, res: NextApiResponse, userId: string) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });
  try {
    // Only let the recipient (or broadcast viewer) dismiss — we don't want one
    // user nuking another user's notification.
    const result = await prisma.notification.deleteMany({
      where: { id, OR: [{ userId }, { userId: null }] },
    });
    if (result.count === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }
    return res.status(204).end();
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") {
      return res.status(404).json({ error: "Notification not found" });
    }
    throw err;
  }
}

async function handleList(req: NextApiRequest, res: NextApiResponse, userId: string) {
  const { unread, type } = req.query;

  // Show notifications addressed to this user OR broadcast (userId === null).
  const where: Prisma.NotificationWhereInput = {
    OR: [{ userId }, { userId: null }],
  };
  if (unread === "true") where.read = false;
  if (typeof type === "string") {
    const dbType = notificationTypeToDb(type);
    if (!dbType) return res.status(400).json({ error: `Unknown notification type: ${type}` });
    where.type = dbType;
  }

  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { at: "desc" } }),
    prisma.notification.count({
      where: { OR: [{ userId }, { userId: null }], read: false },
    }),
  ]);

  return res.status(200).json({
    count: rows.length,
    unreadCount,
    data: rows.map(toNotification),
  });
}

async function handleMarkRead(req: NextApiRequest, res: NextApiResponse, userId: string) {
  const { id, all } = req.query;
  if (all === "true") {
    await prisma.notification.updateMany({
      where: { OR: [{ userId }, { userId: null }], read: false },
      data: { read: true },
    });
    return res.status(200).json({ ok: true });
  }
  if (typeof id !== "string") {
    return res.status(400).json({ error: "id query parameter required (or pass ?all=true)" });
  }
  try {
    const updated = await prisma.notification.update({
      where: { id },
      data: { read: true },
    });
    return res.status(200).json({ data: toNotification(updated) });
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") {
      return res.status(404).json({ error: "Notification not found" });
    }
    throw err;
  }
}
