import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireRole, type Role } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";
import type { Goal as UiGoal } from "@/lib/types";
import {
  GoalCreateSchema,
  GoalUpdateSchema,
  PERIOD_UI_TO_DB,
  STATUS_UI_TO_DB,
  computeLiveProgress,
  deriveStatus,
  serializeGoal,
} from "@/lib/goals";

// Goals are top-down targets set by leadership. Admins only for writes.
const ADMIN_ROLES: ReadonlyArray<Role> = ["super_admin", "admin"];

type Actor = { id: string; name?: string | null; email?: string | null };
const actorDisplay = (u: Actor) => u.name || u.email || "Someone";

function isPrismaKnownError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });
  const actor = session.user as Actor;

  try {
    switch (req.method) {
      case "GET":
        return handleGet(req, res);
      case "POST":
        if (!requireRole(session, res, ADMIN_ROLES)) return;
        return handlePost(req, res, actor);
      case "PUT":
      case "PATCH":
        if (!requireRole(session, res, ADMIN_ROLES)) return;
        return handlePut(req, res);
      case "DELETE":
        if (!requireRole(session, res, ADMIN_ROLES)) return;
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
  const { id, status, period, owner } = req.query;

  if (typeof id === "string") {
    const goal = await prisma.goal.findUnique({ where: { id } });
    if (!goal) return res.status(404).json({ error: "Goal not found" });
    const live = await computeLiveProgress(goal);
    const serialized = serializeGoal(goal);
    if (live !== null) {
      serialized.current = live;
      serialized.status = deriveStatus(goal, live);
    }
    return res.status(200).json({ data: serialized });
  }

  const where: Prisma.GoalWhereInput = {};
  if (typeof status === "string") {
    const dbStatus = STATUS_UI_TO_DB[status as UiGoal["status"]];
    if (!dbStatus) return res.status(400).json({ error: `Unknown status: ${status}` });
    where.status = dbStatus;
  }
  if (typeof period === "string") {
    const dbPeriod = PERIOD_UI_TO_DB[period as UiGoal["period"]];
    if (!dbPeriod) return res.status(400).json({ error: `Unknown period: ${period}` });
    where.period = dbPeriod;
  }
  if (typeof owner === "string") where.owner = owner;

  const rows = await prisma.goal.findMany({ where, orderBy: { dueDate: "asc" } });

  // Overlay live progress per row. Goals with derivable units (apps/leads/
  // interviews) get real counts; everything else keeps stored `current`.
  // Status is re-derived from live progress so a "Completed" badge reflects
  // reality, not the last manual edit.
  const data = await Promise.all(
    rows.map(async (g) => {
      const live = await computeLiveProgress(g);
      const out = serializeGoal(g);
      if (live !== null) {
        out.current = live;
        out.status = deriveStatus(g, live);
      }
      return out;
    }),
  );

  // Summary recomputed from the overlaid view, not the stored statuses, so
  // the chart reflects the live picture too.
  const summary = { total: data.length, onTrack: 0, atRisk: 0, behind: 0, completed: 0 };
  for (const d of data) {
    if (d.status === "On Track") summary.onTrack++;
    else if (d.status === "At Risk") summary.atRisk++;
    else if (d.status === "Behind") summary.behind++;
    else if (d.status === "Completed") summary.completed++;
  }

  return res.status(200).json({ summary, data });
}

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const parsed = GoalCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  // Duplicate-detection: same title + owner + period. Two "Daily Applications"
  // goals for "BD Team" would collide; the same title under a different owner
  // or cadence is allowed.
  const dup = await prisma.goal.findFirst({
    where: {
      title: { equals: input.title.trim(), mode: "insensitive" },
      owner: { equals: input.owner.trim(), mode: "insensitive" },
      period: PERIOD_UI_TO_DB[input.period as UiGoal["period"]],
    },
    select: { id: true },
  });
  if (dup) {
    return res.status(409).json({
      error: "Duplicate goal",
      message: `A ${input.period.toLowerCase()} goal "${input.title}" already exists for ${input.owner}.`,
      existing: { id: dup.id },
    });
  }

  const created = await prisma.goal.create({
    data: {
      title: input.title.trim(),
      target: input.target,
      current: input.current,
      unit: input.unit.trim(),
      period: PERIOD_UI_TO_DB[input.period as UiGoal["period"]],
      owner: input.owner.trim(),
      dueDate: new Date(input.dueDate),
      status: STATUS_UI_TO_DB[input.status as UiGoal["status"]],
    },
  });

  await logActivity({
    type: "follow_up",
    description: `Set ${created.period.toLowerCase()} goal "${created.title}" (target ${created.target} ${created.unit})`,
    meta: `owner: ${created.owner}`,
    userName: actorDisplay(actor),
    userId: actor.id,
  });

  return res.status(201).json({ data: serializeGoal(created) });
}

// --- PUT -------------------------------------------------------------------
async function handlePut(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = GoalUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const data: Prisma.GoalUpdateInput = {};
  if (input.title !== undefined) data.title = input.title.trim();
  if (input.target !== undefined) data.target = input.target;
  if (input.current !== undefined) data.current = input.current;
  if (input.unit !== undefined) data.unit = input.unit.trim();
  if (input.period !== undefined) data.period = PERIOD_UI_TO_DB[input.period as UiGoal["period"]];
  if (input.owner !== undefined) data.owner = input.owner.trim();
  if (input.dueDate !== undefined) data.dueDate = new Date(input.dueDate);
  if (input.status !== undefined) data.status = STATUS_UI_TO_DB[input.status as UiGoal["status"]];

  try {
    const updated = await prisma.goal.update({ where: { id }, data });
    return res.status(200).json({ data: serializeGoal(updated) });
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "Goal not found" });
    }
    throw err;
  }
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  try {
    await prisma.goal.delete({ where: { id } });
    return res.status(204).end();
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "Goal not found" });
    }
    throw err;
  }
}

// --- Errors ----------------------------------------------------------------
function handleError(err: unknown, res: NextApiResponse) {
  if (isPrismaKnownError(err)) {
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Duplicate record", meta: err.meta });
    }
  }
  // eslint-disable-next-line no-console
  console.error("[api/goals] error:", err);
  const message = err instanceof Error ? err.message : "Internal server error";
  return res.status(500).json({ error: message });
}
