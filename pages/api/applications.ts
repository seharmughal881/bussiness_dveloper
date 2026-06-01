import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ApplicationStatus } from "@/lib/types";
import {
  APP_INCLUDE,
  ApplicationCreateSchema,
  ApplicationUpdateSchema,
  STATUS_UI_TO_DB,
  duplicateWhere,
  serializeApplication,
} from "@/lib/applications";
import { auth } from "@/lib/auth";
import { requireRole } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";
import { notifyEvent } from "@/lib/notifications";

// Write policy: BD/admin/super_admin can create + edit applications.
// Developers are read-only (they care about interviews/leads, not the apply pipeline).
const WRITE_ROLES = ["super_admin", "admin", "bd"] as const;
// Only admins can hard-delete — destructive and rare. BD edits status instead.
const DELETE_ROLES = ["super_admin", "admin"] as const;

function isPrismaKnownError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

const MAX_PAGE_SIZE = 100;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Gate behind a session — same approach the rest of the stack uses (see lib/auth.ts).
  const session = await auth(req, res);
  if (!session?.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }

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

// --- GET -------------------------------------------------------------------
async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const { id, profileId, status, portal, workMode, q, page = "1", pageSize = "20" } = req.query;

  if (typeof id === "string") {
    const app = await prisma.application.findUnique({
      where: { id },
      include: APP_INCLUDE,
    });
    if (!app) return res.status(404).json({ error: "Application not found" });
    return res.status(200).json({ data: serializeApplication(app) });
  }

  const where: Prisma.ApplicationWhereInput = {};
  if (typeof profileId === "string") where.profileId = profileId;
  if (typeof status === "string") {
    // Accept the UI-friendly string ("Recruiter Responded") and translate.
    const dbStatus = STATUS_UI_TO_DB[status as keyof typeof STATUS_UI_TO_DB];
    if (!dbStatus) return res.status(400).json({ error: `Unknown status: ${status}` });
    where.status = dbStatus;
  }
  if (typeof portal === "string") where.portal = portal;
  if (typeof workMode === "string") {
    where.workMode = workMode as Prisma.ApplicationWhereInput["workMode"];
  }
  if (typeof q === "string" && q.trim()) {
    const needle = q.trim();
    where.OR = [
      { company: { contains: needle, mode: "insensitive" } },
      { jobTitle: { contains: needle, mode: "insensitive" } },
      { techStack: { has: needle } },
    ];
  }

  const p = Math.max(1, parseInt(page as string, 10) || 1);
  const ps = Math.max(1, Math.min(MAX_PAGE_SIZE, parseInt(pageSize as string, 10) || 20));

  const [count, rows] = await Promise.all([
    prisma.application.count({ where }),
    prisma.application.findMany({
      where,
      include: APP_INCLUDE,
      orderBy: { appliedAt: "desc" },
      skip: (p - 1) * ps,
      take: ps,
    }),
  ]);

  return res.status(200).json({
    count,
    page: p,
    pageSize: ps,
    data: rows.map(serializeApplication),
  });
}

type Actor = { id: string; name: string; email: string };
const actorDisplay = (u: Actor) => u.name || u.email;

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const parsed = ApplicationCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  // Make sure the referenced profile actually exists — otherwise Prisma's
  // foreign-key error message is opaque ("P2003").
  const profile = await prisma.profile.findUnique({
    where: { id: input.profileId },
    select: { id: true },
  });
  if (!profile) {
    return res.status(400).json({ error: `Profile not found: ${input.profileId}` });
  }

  const dup = await prisma.application.findFirst({
    where: duplicateWhere({
      profileId: input.profileId,
      company: input.company,
      jobTitle: input.jobTitle,
    }),
    select: { id: true, status: true, appliedAt: true },
  });
  if (dup) {
    return res.status(409).json({
      error: "Duplicate application",
      message: `An application for ${input.company} — ${input.jobTitle} already exists for this profile.`,
      existing: { id: dup.id },
    });
  }

  const created = await prisma.application.create({
    data: {
      company: input.company.trim(),
      jobTitle: input.jobTitle.trim(),
      portal: input.portal,
      jobUrl: input.jobUrl,
      profileId: input.profileId,
      appliedById: actor.id,
      appliedAt: input.appliedAt ? new Date(input.appliedAt) : new Date(),
      location: input.location,
      workMode: input.workMode as Prisma.ApplicationCreateInput["workMode"],
      salary: input.salary,
      techStack: input.techStack,
      status: STATUS_UI_TO_DB[input.status as ApplicationStatus],
      notes: input.notes,
    },
    include: APP_INCLUDE,
  });

  await logActivity({
    type: "application",
    description: `Applied to ${created.jobTitle} at ${created.company}`,
    meta: `via ${created.profile?.name ?? "—"}`,
    userName: actorDisplay(actor),
    userId: actor.id,
  });

  return res.status(201).json({ data: serializeApplication(created) });
}

// --- PUT -------------------------------------------------------------------
async function handlePut(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = ApplicationUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const existing = await prisma.application.findUnique({
    where: { id },
    select: { id: true, profileId: true, company: true, jobTitle: true, status: true },
  });
  if (!existing) return res.status(404).json({ error: "Application not found" });

  // Only re-check duplicates when the keying fields actually change.
  const newProfileId = input.profileId ?? existing.profileId;
  const newCompany = input.company ?? existing.company;
  const newJobTitle = input.jobTitle ?? existing.jobTitle;
  const keyChanged =
    (input.profileId && input.profileId !== existing.profileId) ||
    (input.company && input.company.trim().toLowerCase() !== existing.company.toLowerCase()) ||
    (input.jobTitle && input.jobTitle.trim().toLowerCase() !== existing.jobTitle.toLowerCase());

  if (keyChanged) {
    const dup = await prisma.application.findFirst({
      where: duplicateWhere({
        profileId: newProfileId,
        company: newCompany,
        jobTitle: newJobTitle,
        excludeId: id,
      }),
      select: { id: true },
    });
    if (dup) {
      return res.status(409).json({
        error: "Duplicate application",
        message: `An application for ${newCompany} — ${newJobTitle} already exists for this profile.`,
        existing: { id: dup.id },
      });
    }
  }

  const data: Prisma.ApplicationUpdateInput = {};
  if (input.company !== undefined) data.company = input.company.trim();
  if (input.jobTitle !== undefined) data.jobTitle = input.jobTitle.trim();
  if (input.portal !== undefined) data.portal = input.portal;
  if (input.jobUrl !== undefined) data.jobUrl = input.jobUrl;
  if (input.profileId !== undefined) data.profile = { connect: { id: input.profileId } };
  if (input.location !== undefined) data.location = input.location;
  if (input.workMode !== undefined) {
    data.workMode = input.workMode as Prisma.ApplicationUpdateInput["workMode"];
  }
  if (input.salary !== undefined) data.salary = input.salary;
  if (input.techStack !== undefined) data.techStack = input.techStack;
  if (input.status !== undefined) data.status = STATUS_UI_TO_DB[input.status as ApplicationStatus];
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.appliedAt !== undefined) data.appliedAt = new Date(input.appliedAt);

  const updated = await prisma.application.update({
    where: { id },
    data,
    include: APP_INCLUDE,
  });

  // Same rule as leads: log status transitions, ignore lower-signal edits
  // like notes or salary tweaks so the feed stays readable.
  const statusChanged =
    !!input.status &&
    existing.status !== STATUS_UI_TO_DB[input.status as ApplicationStatus];
  if (statusChanged) {
    await logActivity({
      type: "application",
      description: `${updated.company} → ${input.status}`,
      userName: actorDisplay(actor),
      userId: actor.id,
    });

    // Bell-worthy transitions only: pipeline-advancing moves, not rejections.
    if (input.status === "Offer Received") {
      await notifyEvent({
        type: "lead",
        title: "Offer received 🎉",
        body: `${updated.company} — ${updated.jobTitle}`,
      });
    } else if (input.status === "Recruiter Responded") {
      await notifyEvent({
        type: "lead",
        title: "Recruiter replied",
        body: `${updated.company} responded on ${updated.profile?.name ?? "your application"}.`,
      });
    }
  }

  return res.status(200).json({ data: serializeApplication(updated) });
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  try {
    await prisma.application.delete({ where: { id } });
    return res.status(204).end();
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "Application not found" });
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
  console.error("[api/applications] error:", err);
  return res.status(500).json({ error: message });
}
