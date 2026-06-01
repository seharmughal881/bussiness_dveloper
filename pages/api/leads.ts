import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  LEAD_INCLUDE,
  LeadCreateSchema,
  LeadUpdateSchema,
  PRIORITY_UI_TO_DB,
  STAGE_DB_TO_UI,
  STAGE_UI_TO_DB,
  serializeLead,
} from "@/lib/leads";
import type { LeadStage } from "@/lib/types";
import { auth } from "@/lib/auth";
import { requireRole } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";
import { notifyEvent } from "@/lib/notifications";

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

// Duplicate-detection key: same profile + same company + same contact email
// (case-insensitive). Two leads at the same company with different contacts
// are allowed; the same contact pitched twice from the same profile is not.
function leadDuplicateWhere(input: {
  profileId: string;
  company: string;
  contactEmail: string;
  excludeId?: string;
}): Prisma.LeadWhereInput {
  return {
    profileId: input.profileId,
    company: { equals: input.company.trim(), mode: "insensitive" },
    contactEmail: { equals: input.contactEmail.trim(), mode: "insensitive" },
    ...(input.excludeId ? { NOT: { id: input.excludeId } } : {}),
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  try {
    switch (req.method) {
      case "GET":
        return handleGet(req, res);
      case "POST":
        if (!requireRole(session, res, WRITE_ROLES)) return;
        return handlePost(req, res, session.user);
      case "PUT":
      case "PATCH":
        if (!requireRole(session, res, WRITE_ROLES)) return;
        return handlePut(req, res, session.user);
      case "DELETE":
        if (!requireRole(session, res, DELETE_ROLES)) return;
        return handleDelete(req, res);
      default:
        res.setHeader("Allow", "GET, POST, PUT, PATCH, DELETE");
        return res.status(405).json({ error: `Method ${req.method} not allowed` });
    }
  } catch (err) {
    return handleError(err, res);
  }
}

type Actor = { id: string; name: string; email: string };
const actorDisplay = (u: Actor) => u.name || u.email;

// --- GET -------------------------------------------------------------------
async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const { id, stage, priority, profileId, q, page = "1", pageSize = "100" } = req.query;

  if (typeof id === "string") {
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: LEAD_INCLUDE,
    });
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    return res.status(200).json({ data: serializeLead(lead) });
  }

  const where: Prisma.LeadWhereInput = {};
  if (typeof stage === "string") {
    const dbStage = STAGE_UI_TO_DB[stage as LeadStage];
    if (!dbStage) return res.status(400).json({ error: `Unknown stage: ${stage}` });
    where.stage = dbStage;
  }
  if (typeof priority === "string") {
    const dbPriority = PRIORITY_UI_TO_DB[priority as keyof typeof PRIORITY_UI_TO_DB];
    if (!dbPriority) return res.status(400).json({ error: `Unknown priority: ${priority}` });
    where.priority = dbPriority;
  }
  if (typeof profileId === "string") where.profileId = profileId;
  if (typeof q === "string" && q.trim()) {
    const needle = q.trim();
    where.OR = [
      { company: { contains: needle, mode: "insensitive" } },
      { contactName: { contains: needle, mode: "insensitive" } },
      { contactEmail: { contains: needle, mode: "insensitive" } },
      { tags: { has: needle } },
    ];
  }

  const p = Math.max(1, parseInt(page as string, 10) || 1);
  const ps = Math.max(1, Math.min(MAX_PAGE_SIZE, parseInt(pageSize as string, 10) || 100));

  const [count, rows, totalValueAgg, byStageGroups] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      include: LEAD_INCLUDE,
      orderBy: { lastActivity: "desc" },
      skip: (p - 1) * ps,
      take: ps,
    }),
    prisma.lead.aggregate({ where, _sum: { estimatedValue: true } }),
    prisma.lead.groupBy({
      where,
      by: ["stage"],
      _count: { _all: true },
    }),
  ]);

  const byStage = byStageGroups.reduce<Record<string, number>>((acc, g) => {
    acc[STAGE_DB_TO_UI[g.stage]] = g._count._all;
    return acc;
  }, {});

  return res.status(200).json({
    count,
    page: p,
    pageSize: ps,
    totalValue: totalValueAgg._sum.estimatedValue ?? 0,
    byStage,
    data: rows.map(serializeLead),
  });
}

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const parsed = LeadCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const profile = await prisma.profile.findUnique({
    where: { id: input.profileId },
    select: { id: true },
  });
  if (!profile) {
    return res.status(400).json({ error: `Profile not found: ${input.profileId}` });
  }

  if (input.assignedDevId) {
    const dev = await prisma.user.findUnique({
      where: { id: input.assignedDevId },
      select: { id: true },
    });
    if (!dev) {
      return res
        .status(400)
        .json({ error: `Assigned developer not found: ${input.assignedDevId}` });
    }
  }

  const dup = await prisma.lead.findFirst({
    where: leadDuplicateWhere({
      profileId: input.profileId,
      company: input.company,
      contactEmail: input.contactEmail,
    }),
    select: { id: true },
  });
  if (dup) {
    return res.status(409).json({
      error: "Duplicate lead",
      message: `A lead at ${input.company} for ${input.contactEmail} already exists on this profile.`,
      existing: { id: dup.id },
    });
  }

  const created = await prisma.lead.create({
    data: {
      company: input.company.trim(),
      contactName: input.contactName.trim(),
      contactEmail: input.contactEmail.trim(),
      contactPhone: input.contactPhone,
      profileId: input.profileId,
      assignedDevId: input.assignedDevId,
      stage: STAGE_UI_TO_DB[input.stage as LeadStage],
      priority: PRIORITY_UI_TO_DB[input.priority as "Low" | "Medium" | "High"],
      estimatedValue: input.estimatedValue,
      tags: input.tags,
      notes: input.notes,
      nextFollowUp: input.nextFollowUp ? new Date(input.nextFollowUp) : null,
      lastActivity: input.lastActivity ? new Date(input.lastActivity) : new Date(),
    },
    include: LEAD_INCLUDE,
  });

  await logActivity({
    type: "lead",
    description: `Added '${created.company}' lead`,
    meta: `via ${created.profile?.name ?? "—"}`,
    userName: actorDisplay(actor),
    userId: actor.id,
  });

  return res.status(201).json({ data: serializeLead(created) });
}

// --- PUT / PATCH -----------------------------------------------------------
async function handlePut(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = LeadUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const existing = await prisma.lead.findUnique({
    where: { id },
    select: { id: true, profileId: true, company: true, contactEmail: true, stage: true },
  });
  if (!existing) return res.status(404).json({ error: "Lead not found" });

  const newProfileId = input.profileId ?? existing.profileId;
  const newCompany = input.company ?? existing.company;
  const newContactEmail = input.contactEmail ?? existing.contactEmail;
  const keyChanged =
    (input.profileId && input.profileId !== existing.profileId) ||
    (input.company && input.company.trim().toLowerCase() !== existing.company.toLowerCase()) ||
    (input.contactEmail &&
      input.contactEmail.trim().toLowerCase() !== existing.contactEmail.toLowerCase());
  if (keyChanged) {
    const dup = await prisma.lead.findFirst({
      where: leadDuplicateWhere({
        profileId: newProfileId,
        company: newCompany,
        contactEmail: newContactEmail,
        excludeId: id,
      }),
      select: { id: true },
    });
    if (dup) {
      return res.status(409).json({
        error: "Duplicate lead",
        message: `A lead at ${newCompany} for ${newContactEmail} already exists on this profile.`,
        existing: { id: dup.id },
      });
    }
  }

  const data: Prisma.LeadUpdateInput = {};
  if (input.company !== undefined) data.company = input.company.trim();
  if (input.contactName !== undefined) data.contactName = input.contactName.trim();
  if (input.contactEmail !== undefined) data.contactEmail = input.contactEmail.trim();
  if (input.contactPhone !== undefined) data.contactPhone = input.contactPhone;
  if (input.profileId !== undefined) data.profile = { connect: { id: input.profileId } };
  if (input.stage !== undefined) data.stage = STAGE_UI_TO_DB[input.stage as LeadStage];
  if (input.priority !== undefined)
    data.priority = PRIORITY_UI_TO_DB[input.priority as "Low" | "Medium" | "High"];
  if (input.estimatedValue !== undefined) data.estimatedValue = input.estimatedValue;
  if (input.tags !== undefined) data.tags = input.tags;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.nextFollowUp !== undefined) {
    data.nextFollowUp = input.nextFollowUp ? new Date(input.nextFollowUp) : null;
  }

  // assignedDevId takes precedence; assignedDev (name) is an alternate path the
  // existing UI uses — resolve it to a user id by best-effort name match so the
  // mock-style PATCH (which sent `assignedDev: "Omar Sheikh"`) keeps working.
  if (input.assignedDevId !== undefined) {
    data.assignedDev = input.assignedDevId
      ? { connect: { id: input.assignedDevId } }
      : { disconnect: true };
  } else if (input.assignedDev !== undefined) {
    if (input.assignedDev) {
      const dev = await prisma.user.findFirst({
        where: { name: input.assignedDev },
        select: { id: true },
      });
      if (!dev) {
        return res
          .status(400)
          .json({ error: `Assigned developer not found by name: ${input.assignedDev}` });
      }
      data.assignedDev = { connect: { id: dev.id } };
    } else {
      data.assignedDev = { disconnect: true };
    }
  }

  // PATCH semantics: always bump lastActivity (unless the caller supplied one).
  data.lastActivity = input.lastActivity ? new Date(input.lastActivity) : new Date();

  const updated = await prisma.lead.update({
    where: { id },
    data,
    include: LEAD_INCLUDE,
  });

  // Stage transitions are the user-visible event worth logging — quietly
  // skip activity rows for tag/notes/follow-up tweaks so the feed stays
  // signal-heavy. Compare on the input's UI stage to avoid re-translating.
  const stageChanged =
    !!input.stage && existing.stage !== STAGE_UI_TO_DB[input.stage as LeadStage];
  if (stageChanged) {
    await logActivity({
      type: "lead",
      description: `Moved '${updated.company}' lead to ${input.stage}`,
      userName: actorDisplay(actor),
      userId: actor.id,
    });

    // High-signal stage transitions also fire a broadcast notification so the
    // admin/owner sees them in the bell. Lost stays in the activity feed only.
    if (input.stage === "Won") {
      await notifyEvent({
        type: "lead",
        title: "Lead won 🎉",
        body: `${updated.company} — ${updated.contactName} closed by ${actorDisplay(actor)}.`,
      });
    } else if (input.stage === "Offer") {
      await notifyEvent({
        type: "lead",
        title: "Offer extended",
        body: `${updated.company} — ${updated.contactName}`,
      });
    }
  }

  return res.status(200).json({ data: serializeLead(updated) });
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  try {
    await prisma.lead.delete({ where: { id } });
    return res.status(204).end();
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "Lead not found" });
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
    if (err.code === "P2003") {
      return res.status(400).json({ error: "Invalid reference", meta: err.meta });
    }
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  // eslint-disable-next-line no-console
  console.error("[api/leads] error:", err);
  return res.status(500).json({ error: message });
}
