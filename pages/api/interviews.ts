import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  INTERVIEW_INCLUDE,
  InterviewCreateSchema,
  InterviewUpdateSchema,
  STATUS_UI_TO_DB,
  TYPE_UI_TO_DB,
  serializeInterview,
} from "@/lib/interviews";
import {
  deleteRemote,
  isGoogleSyncEnabled,
  pushEvent,
} from "@/lib/google-calendar";
import { auth } from "@/lib/auth";
import { requireRole } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";
import type { InterviewStatus, InterviewType } from "@/lib/types";

// BD owns scheduling, admins can clean up. Developers update feedback via
// a narrower endpoint — for now they're read-only here.
const WRITE_ROLES = ["super_admin", "admin", "bd"] as const;
const DELETE_ROLES = ["super_admin", "admin"] as const;

function isPrismaKnownError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

const MAX_PAGE_SIZE = 200;

type Actor = { id: string; name?: string | null; email?: string | null };
const actorDisplay = (u: Actor) => u.name || u.email || "Someone";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });
  const actor = session.user as Actor;

  try {
    switch (req.method) {
      case "GET":
        return handleGet(req, res);
      case "POST":
        if (!requireRole(session, res, WRITE_ROLES)) return;
        return handlePost(req, res, actor);
      case "PUT":
      case "PATCH":
        if (!requireRole(session, res, WRITE_ROLES)) return;
        return handlePatch(req, res);
      case "DELETE":
        if (!requireRole(session, res, DELETE_ROLES)) return;
        return handleDelete(req, res);
      default:
        res.setHeader("Allow", "GET, POST, PATCH, PUT, DELETE");
        return res.status(405).json({ error: `Method ${req.method} not allowed` });
    }
  } catch (err) {
    return handleError(err, res);
  }
}

// --- GET -------------------------------------------------------------------
async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const {
    id,
    developer,
    status,
    type,
    from,
    to,
    profileName,
    profileId,
    q,
    page = "1",
    pageSize = "100",
  } = req.query;

  if (typeof id === "string") {
    const iv = await prisma.interview.findUnique({
      where: { id },
      include: INTERVIEW_INCLUDE,
    });
    if (!iv) return res.status(404).json({ error: "Interview not found" });
    return res.status(200).json({ data: serializeInterview(iv) });
  }

  const where: Prisma.InterviewWhereInput = {};
  if (typeof type === "string") {
    const dbType = TYPE_UI_TO_DB[type as InterviewType];
    if (!dbType) return res.status(400).json({ error: `Unknown type: ${type}` });
    where.type = dbType;
  }
  if (typeof status === "string") {
    const dbStatus = STATUS_UI_TO_DB[status as InterviewStatus];
    if (!dbStatus) return res.status(400).json({ error: `Unknown status: ${status}` });
    where.status = dbStatus;
  }
  if (typeof profileId === "string") where.profileId = profileId;
  if (typeof profileName === "string" && profileName.trim()) {
    where.profile = { name: profileName };
  }
  if (typeof developer === "string" && developer.trim()) {
    where.developer = { name: developer };
  }
  if (typeof from === "string" || typeof to === "string") {
    const startRange: { gte?: Date; lte?: Date } = {};
    if (typeof from === "string") {
      const d = new Date(from);
      if (!isNaN(d.getTime())) startRange.gte = d;
    }
    if (typeof to === "string") {
      const d = new Date(to);
      if (!isNaN(d.getTime())) startRange.lte = d;
    }
    if (startRange.gte || startRange.lte) where.start = startRange;
  }
  if (typeof q === "string" && q.trim()) {
    const needle = q.trim();
    where.OR = [
      { title: { contains: needle, mode: "insensitive" } },
      { company: { contains: needle, mode: "insensitive" } },
    ];
  }

  const p = Math.max(1, parseInt(page as string, 10) || 1);
  const ps = Math.max(1, Math.min(MAX_PAGE_SIZE, parseInt(pageSize as string, 10) || 100));

  const [count, rows] = await Promise.all([
    prisma.interview.count({ where }),
    prisma.interview.findMany({
      where,
      include: INTERVIEW_INCLUDE,
      orderBy: { start: "asc" },
      skip: (p - 1) * ps,
      take: ps,
    }),
  ]);

  return res.status(200).json({
    count,
    page: p,
    pageSize: ps,
    data: rows.map(serializeInterview),
    googleSync: isGoogleSyncEnabled(),
  });
}

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const parsed = InterviewCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  if (new Date(input.end) <= new Date(input.start)) {
    return res.status(400).json({ error: "end must be after start" });
  }

  const profile = await prisma.profile.findUnique({
    where: { id: input.profileId },
    select: { id: true },
  });
  if (!profile) {
    return res.status(400).json({ error: `Profile not found: ${input.profileId}` });
  }
  if (input.developerId) {
    const dev = await prisma.user.findUnique({
      where: { id: input.developerId },
      select: { id: true },
    });
    if (!dev) {
      return res
        .status(400)
        .json({ error: `Developer not found: ${input.developerId}` });
    }
  }

  const created = await prisma.interview.create({
    data: {
      title: input.title.trim(),
      company: input.company.trim(),
      profileId: input.profileId,
      developerId: input.developerId,
      start: new Date(input.start),
      end: new Date(input.end),
      meetingLink: input.meetingLink,
      type: TYPE_UI_TO_DB[input.type as InterviewType],
      round: input.round,
      timezone: input.timezone,
      status: STATUS_UI_TO_DB[input.status as InterviewStatus],
      notes: input.notes,
      feedback: input.feedback,
    },
    include: INTERVIEW_INCLUDE,
  });

  const synced = await trySync(() => pushEvent(created));

  await logActivity({
    type: "interview",
    description: `Scheduled ${created.type} interview "${created.title}"`,
    meta: created.company ? `with ${created.company}` : undefined,
    userName: actorDisplay(actor),
    userId: actor.id,
  });

  return res
    .status(201)
    .json({ data: serializeInterview(synced ?? created), stubLink: false });
}

// --- PATCH -----------------------------------------------------------------
async function handlePatch(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = InterviewUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const existing = await prisma.interview.findUnique({
    where: { id },
    select: { start: true, end: true },
  });
  if (!existing) return res.status(404).json({ error: "Interview not found" });

  // Validate the combined start/end before writing.
  const nextStart = input.start ? new Date(input.start) : existing.start;
  const nextEnd = input.end ? new Date(input.end) : existing.end;
  if (nextEnd <= nextStart) {
    return res.status(400).json({ error: "end must be after start" });
  }

  const data: Prisma.InterviewUpdateInput = {};
  if (input.title !== undefined) data.title = input.title.trim();
  if (input.company !== undefined) data.company = input.company.trim();
  if (input.profileId !== undefined) data.profile = { connect: { id: input.profileId } };
  if (input.developerId !== undefined) {
    data.developer = input.developerId
      ? { connect: { id: input.developerId } }
      : { disconnect: true };
  }
  if (input.start !== undefined) data.start = new Date(input.start);
  if (input.end !== undefined) data.end = new Date(input.end);
  if (input.meetingLink !== undefined) data.meetingLink = input.meetingLink;
  if (input.type !== undefined) data.type = TYPE_UI_TO_DB[input.type as InterviewType];
  if (input.round !== undefined) data.round = input.round;
  if (input.timezone !== undefined) data.timezone = input.timezone;
  if (input.status !== undefined) data.status = STATUS_UI_TO_DB[input.status as InterviewStatus];
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.feedback !== undefined) data.feedback = input.feedback;

  const updated = await prisma.interview.update({
    where: { id },
    data,
    include: INTERVIEW_INCLUDE,
  });
  const synced = await trySync(() => pushEvent(updated));
  return res.status(200).json({ data: serializeInterview(synced ?? updated) });
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  try {
    const removed = await prisma.interview.delete({
      where: { id },
      select: { externalId: true },
    });
    await trySync(() => deleteRemote(removed.externalId));
    return res.status(200).json({ ok: true });
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "Interview not found" });
    }
    throw err;
  }
}

// Best-effort Google sync. We don't want a Google outage to block the write
// path — the local DB is the source of truth, and `syncAll` will reconcile.
async function trySync<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[api/interviews] google sync failed:", err);
    return null;
  }
}

// --- Errors ----------------------------------------------------------------
function handleError(err: unknown, res: NextApiResponse) {
  if (isPrismaKnownError(err)) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Duplicate record", meta: err.meta });
    }
    if (err.code === "P2003") {
      return res.status(400).json({ error: "Invalid reference", meta: err.meta });
    }
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  // eslint-disable-next-line no-console
  console.error("[api/interviews] error:", err);
  return res.status(500).json({ error: message });
}
