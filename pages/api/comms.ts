import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  CHANNEL_UI_TO_DB,
  CommCreateSchema,
  CommUpdateSchema,
  DIRECTION_UI_TO_DB,
  serializeComm,
} from "@/lib/comms";
import { auth } from "@/lib/auth";

const MAX_PAGE_SIZE = 500;

function handleError(err: unknown, res: NextApiResponse) {
  console.error("[api/comms] error", err);
  return res
    .status(500)
    .json({ error: err instanceof Error ? err.message : "Internal error" });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  try {
    switch (req.method) {
      case "GET":
        return handleGet(req, res);
      case "POST":
        return handlePost(req, res);
      case "PUT":
      case "PATCH":
        return handlePatch(req, res);
      case "DELETE":
        return handleDelete(req, res);
      default:
        res.setHeader("Allow", "GET, POST, PUT, PATCH, DELETE");
        return res.status(405).json({ error: `Method ${req.method} not allowed` });
    }
  } catch (err) {
    return handleError(err, res);
  }
}

// --- GET -------------------------------------------------------------------
async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const { id, leadId, channel, direction, page = "1", pageSize = "100" } = req.query;

  if (typeof id === "string") {
    const row = await prisma.commLog.findUnique({ where: { id } });
    if (!row) return res.status(404).json({ error: "Comm not found" });
    return res.status(200).json({ data: serializeComm(row) });
  }

  const where: Prisma.CommLogWhereInput = {};
  if (typeof leadId === "string") where.leadId = leadId;
  if (typeof channel === "string") {
    const dbChannel = CHANNEL_UI_TO_DB[channel as keyof typeof CHANNEL_UI_TO_DB];
    if (!dbChannel) return res.status(400).json({ error: `Unknown channel: ${channel}` });
    where.channel = dbChannel;
  }
  if (typeof direction === "string") {
    const dbDirection = DIRECTION_UI_TO_DB[direction as keyof typeof DIRECTION_UI_TO_DB];
    if (!dbDirection) {
      return res.status(400).json({ error: `Unknown direction: ${direction}` });
    }
    where.direction = dbDirection;
  }

  const p = Math.max(1, parseInt(page as string, 10) || 1);
  const ps = Math.max(1, Math.min(MAX_PAGE_SIZE, parseInt(pageSize as string, 10) || 100));

  const [count, rows] = await Promise.all([
    prisma.commLog.count({ where }),
    prisma.commLog.findMany({
      where,
      orderBy: { at: "desc" },
      skip: (p - 1) * ps,
      take: ps,
    }),
  ]);

  return res.status(200).json({
    count,
    page: p,
    pageSize: ps,
    data: rows.map(serializeComm),
  });
}

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse) {
  const parsed = CommCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  // FK validation surfaces a 400 instead of letting Prisma raise P2003.
  const lead = await prisma.lead.findUnique({
    where: { id: input.leadId },
    select: { id: true },
  });
  if (!lead) return res.status(400).json({ error: `Lead not found: ${input.leadId}` });

  const created = await prisma.commLog.create({
    data: {
      leadId: input.leadId,
      channel: input.channel,
      direction: input.direction,
      subject: input.subject,
      preview: input.preview,
      by: input.by,
      at: input.at ? new Date(input.at) : undefined,
    },
  });
  return res.status(201).json({ data: serializeComm(created) });
}

// --- PUT / PATCH -----------------------------------------------------------
async function handlePatch(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = CommUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const data: Prisma.CommLogUpdateInput = {};
  if (input.channel !== undefined) data.channel = input.channel;
  if (input.direction !== undefined) data.direction = input.direction;
  if (input.subject !== undefined) data.subject = input.subject;
  if (input.preview !== undefined) data.preview = input.preview;
  if (input.by !== undefined) data.by = input.by;
  if (input.at !== undefined) data.at = new Date(input.at);

  try {
    const row = await prisma.commLog.update({ where: { id }, data });
    return res.status(200).json({ data: serializeComm(row) });
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") {
      return res.status(404).json({ error: "Comm not found" });
    }
    throw err;
  }
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });
  try {
    await prisma.commLog.delete({ where: { id } });
    return res.status(200).json({ ok: true });
  } catch (err) {
    if ((err as { code?: string }).code === "P2025") {
      return res.status(404).json({ error: "Comm not found" });
    }
    throw err;
  }
}
