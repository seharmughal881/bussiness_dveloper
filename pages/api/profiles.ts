import type { NextApiRequest, NextApiResponse } from "next";
import { ApplicationStatus, LeadStage, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  AVAILABILITY_UI_TO_DB,
  PROFILE_INCLUDE,
  ProfileCreateSchema,
  ProfileUpdateSchema,
  STATUS_UI_TO_DB,
  serializeProfile,
} from "@/lib/profiles";
import type { Profile as UiProfile } from "@/lib/types";
import { auth } from "@/lib/auth";
import { requireRole } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";

type Actor = { id: string; name?: string | null; email?: string | null };
const actorDisplay = (u: Actor) => u.name || u.email || "Someone";

// Profiles are the personas BD uses for outreach — sensitive enough that
// only admins can create/edit/delete them. BD members read but don't mutate.
const ADMIN_ROLES = ["super_admin", "admin"] as const;

function isPrismaKnownError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

const MAX_PAGE_SIZE = 200;

// Application statuses that count as "responded" for the response-rate metric.
const RESPONDED_STATUSES: ApplicationStatus[] = [
  "RecruiterResponded",
  "ScreeningScheduled",
  "InterviewScheduled",
  "OfferReceived",
];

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

// --- helpers ---------------------------------------------------------------
// Compute the responded-count + won-count for a set of profile ids in two
// grouped queries, returning a per-profile-id map.
async function computeStatsForProfiles(profileIds: string[]) {
  if (profileIds.length === 0) {
    return new Map<string, { responded: number; won: number }>();
  }

  const [respondedGroups, wonGroups] = await Promise.all([
    prisma.application.groupBy({
      by: ["profileId"],
      where: {
        profileId: { in: profileIds },
        status: { in: RESPONDED_STATUSES },
      },
      _count: { _all: true },
    }),
    prisma.lead.groupBy({
      by: ["profileId"],
      where: { profileId: { in: profileIds }, stage: LeadStage.Won },
      _count: { _all: true },
    }),
  ]);

  const map = new Map<string, { responded: number; won: number }>();
  for (const id of profileIds) map.set(id, { responded: 0, won: 0 });
  for (const r of respondedGroups) {
    const cur = map.get(r.profileId) ?? { responded: 0, won: 0 };
    cur.responded = r._count._all;
    map.set(r.profileId, cur);
  }
  for (const w of wonGroups) {
    const cur = map.get(w.profileId) ?? { responded: 0, won: 0 };
    cur.won = w._count._all;
    map.set(w.profileId, cur);
  }
  return map;
}

// --- GET -------------------------------------------------------------------
async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const { id, status, nationality, q, page = "1", pageSize = "100" } = req.query;

  if (typeof id === "string") {
    const profile = await prisma.profile.findUnique({
      where: { id },
      include: PROFILE_INCLUDE,
    });
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    const stats = await computeStatsForProfiles([profile.id]);
    return res.status(200).json({ data: serializeProfile(profile, stats.get(profile.id)) });
  }

  const where: Prisma.ProfileWhereInput = {};
  if (typeof status === "string") {
    const dbStatus = STATUS_UI_TO_DB[status as UiProfile["status"]];
    if (!dbStatus) return res.status(400).json({ error: `Unknown status: ${status}` });
    where.status = dbStatus;
  }
  if (typeof nationality === "string") where.nationality = nationality;
  if (typeof q === "string" && q.trim()) {
    const needle = q.trim();
    where.OR = [
      { name: { contains: needle, mode: "insensitive" } },
      { email: { contains: needle, mode: "insensitive" } },
      { skills: { has: needle } },
    ];
  }

  const p = Math.max(1, parseInt(page as string, 10) || 1);
  const ps = Math.max(1, Math.min(MAX_PAGE_SIZE, parseInt(pageSize as string, 10) || 100));

  const [count, rows] = await Promise.all([
    prisma.profile.count({ where }),
    prisma.profile.findMany({
      where,
      include: PROFILE_INCLUDE,
      orderBy: { name: "asc" },
      skip: (p - 1) * ps,
      take: ps,
    }),
  ]);

  const stats = await computeStatsForProfiles(rows.map((r) => r.id));
  return res.status(200).json({
    count,
    page: p,
    pageSize: ps,
    data: rows.map((row) => serializeProfile(row, stats.get(row.id))),
  });
}

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const parsed = ProfileCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  try {
    const created = await prisma.profile.create({
      data: {
        name: input.name.trim(),
        nationality: input.nationality.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        linkedinUrl: input.linkedinUrl,
        portfolioUrl: input.portfolioUrl,
        skills: input.skills,
        experienceYears: input.experienceYears,
        availability:
          AVAILABILITY_UI_TO_DB[input.availability as UiProfile["availability"]],
        hourlyRate: input.hourlyRate,
        timezone: input.timezone,
        status: STATUS_UI_TO_DB[input.status as UiProfile["status"]],
        notes: input.notes,
      },
      include: PROFILE_INCLUDE,
    });

    await logActivity({
      type: "follow_up",
      description: `Created profile "${created.name}"`,
      meta: created.nationality,
      userName: actorDisplay(actor),
      userId: actor.id,
    });

    return res
      .status(201)
      .json({ data: serializeProfile(created, { responded: 0, won: 0 }) });
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2002") {
      return res.status(409).json({ error: "A profile with that email already exists" });
    }
    throw err;
  }
}

// --- PUT / PATCH -----------------------------------------------------------
async function handlePut(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = ProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const data: Prisma.ProfileUpdateInput = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.nationality !== undefined) data.nationality = input.nationality.trim();
  if (input.email !== undefined) data.email = input.email.trim().toLowerCase();
  if (input.phone !== undefined) data.phone = input.phone;
  if (input.linkedinUrl !== undefined) data.linkedinUrl = input.linkedinUrl;
  if (input.portfolioUrl !== undefined) data.portfolioUrl = input.portfolioUrl;
  if (input.skills !== undefined) data.skills = input.skills;
  if (input.experienceYears !== undefined) data.experienceYears = input.experienceYears;
  if (input.availability !== undefined) {
    data.availability =
      AVAILABILITY_UI_TO_DB[input.availability as UiProfile["availability"]];
  }
  if (input.hourlyRate !== undefined) data.hourlyRate = input.hourlyRate;
  if (input.timezone !== undefined) data.timezone = input.timezone;
  if (input.status !== undefined) {
    data.status = STATUS_UI_TO_DB[input.status as UiProfile["status"]];
  }
  if (input.notes !== undefined) data.notes = input.notes;

  try {
    const updated = await prisma.profile.update({
      where: { id },
      data,
      include: PROFILE_INCLUDE,
    });
    const stats = await computeStatsForProfiles([updated.id]);
    return res
      .status(200)
      .json({ data: serializeProfile(updated, stats.get(updated.id)) });
  } catch (err) {
    if (isPrismaKnownError(err)) {
      if (err.code === "P2025") return res.status(404).json({ error: "Profile not found" });
      if (err.code === "P2002") {
        return res.status(409).json({ error: "A profile with that email already exists" });
      }
    }
    throw err;
  }
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  try {
    await prisma.profile.delete({ where: { id } });
    return res.status(204).end();
  } catch (err) {
    if (isPrismaKnownError(err)) {
      if (err.code === "P2025") return res.status(404).json({ error: "Profile not found" });
      if (err.code === "P2003") {
        return res
          .status(409)
          .json({ error: "Profile has dependent records (applications/leads/interviews)" });
      }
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
  console.error("[api/profiles] error:", err);
  return res.status(500).json({ error: message });
}
