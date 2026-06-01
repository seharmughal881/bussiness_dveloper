import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  FILE_INCLUDE,
  FTYPE_UI_TO_DB,
  FileCreateSchema,
  FileUpdateSchema,
  serializeFile,
} from "@/lib/files";
import type { FileItem } from "@/lib/types";
import { auth } from "@/lib/auth";
import { requireRole } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";

// BD can upload (resumes, screenshots, etc.); deletes are admin-only because
// they remove the historical record entirely.
const WRITE_ROLES = ["super_admin", "admin", "bd"] as const;
const DELETE_ROLES = ["super_admin", "admin"] as const;

const MAX_PAGE_SIZE = 200;

function isPrismaKnownError(err: unknown): err is { code: string; meta?: unknown } {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  );
}

// File uploads tied to a profile (resume/cover_letter/offer_letter/screenshot)
// surface as `application`-type activity. Standalone notes fall back to
// `follow_up` since the activity feed has no first-class "file" channel.
function activityTypeForFile(uiType: FileItem["type"]): "application" | "follow_up" {
  return uiType === "note" ? "follow_up" : "application";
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
        return handlePut(req, res);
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
  const { id, type, profile, q, page = "1", pageSize = "100" } = req.query;

  if (typeof id === "string") {
    const row = await prisma.fileItem.findUnique({
      where: { id },
      include: FILE_INCLUDE,
    });
    if (!row) return res.status(404).json({ error: "File not found" });
    return res.status(200).json({ data: serializeFile(row) });
  }

  const where: Prisma.FileItemWhereInput = {};
  if (typeof type === "string") {
    const dbType = FTYPE_UI_TO_DB[type as FileItem["type"]];
    if (!dbType) return res.status(400).json({ error: `Unknown file type: ${type}` });
    where.type = dbType;
  }
  // `profile` is a human-readable name (matches the legacy contract). Resolve
  // it to a profileId; if no profile matches, return an empty result rather
  // than every file in the system.
  if (typeof profile === "string" && profile.trim()) {
    const match = await prisma.profile.findFirst({
      where: { name: { equals: profile.trim(), mode: "insensitive" } },
      select: { id: true },
    });
    if (!match) {
      return res.status(200).json({ count: 0, page: 1, pageSize: 0, data: [] });
    }
    where.profileId = match.id;
  }
  if (typeof q === "string" && q.trim()) {
    where.name = { contains: q.trim(), mode: "insensitive" };
  }

  const p = Math.max(1, parseInt(page as string, 10) || 1);
  const ps = Math.max(1, Math.min(MAX_PAGE_SIZE, parseInt(pageSize as string, 10) || 100));

  const [count, rows] = await Promise.all([
    prisma.fileItem.count({ where }),
    prisma.fileItem.findMany({
      where,
      include: FILE_INCLUDE,
      orderBy: { uploadedAt: "desc" },
      skip: (p - 1) * ps,
      take: ps,
    }),
  ]);

  return res.status(200).json({
    count,
    page: p,
    pageSize: ps,
    data: rows.map(serializeFile),
  });
}

// --- POST ------------------------------------------------------------------
async function handlePost(req: NextApiRequest, res: NextApiResponse, actor: Actor) {
  const parsed = FileCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  // FK pre-check so the caller gets a clear "profile not found" instead of
  // Prisma's opaque P2003.
  if (input.profileId) {
    const profile = await prisma.profile.findUnique({
      where: { id: input.profileId },
      select: { id: true },
    });
    if (!profile) {
      return res.status(400).json({ error: `Profile not found: ${input.profileId}` });
    }
  }
  if (input.uploadedById) {
    const uploader = await prisma.user.findUnique({
      where: { id: input.uploadedById },
      select: { id: true },
    });
    if (!uploader) {
      return res.status(400).json({ error: `Uploader not found: ${input.uploadedById}` });
    }
  }

  // Default the uploader to the calling user when the client didn't specify
  // one — most uploads should attribute to the session user.
  const uploadedById = input.uploadedById ?? actor.id;

  const created = await prisma.fileItem.create({
    data: {
      name: input.name.trim(),
      type: FTYPE_UI_TO_DB[input.type as FileItem["type"]],
      size: input.size,
      sizeBytes: input.sizeBytes,
      url: input.url,
      profileId: input.profileId,
      uploadedById,
    },
    include: FILE_INCLUDE,
  });

  await logActivity({
    type: activityTypeForFile(input.type as FileItem["type"]),
    description: `Uploaded file '${created.name}'`,
    meta: created.profile?.name ? `for ${created.profile.name}` : undefined,
    userName: actorDisplay(actor),
    userId: actor.id,
  });

  return res.status(201).json({ data: serializeFile(created) });
}

// --- PUT / PATCH -----------------------------------------------------------
async function handlePut(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  const parsed = FileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  const existing = await prisma.fileItem.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return res.status(404).json({ error: "File not found" });

  // FK pre-checks for the optional reference columns. Null is allowed and
  // means "disconnect"; an unknown id is a 400 with a clear error.
  if (input.profileId) {
    const profile = await prisma.profile.findUnique({
      where: { id: input.profileId },
      select: { id: true },
    });
    if (!profile) {
      return res.status(400).json({ error: `Profile not found: ${input.profileId}` });
    }
  }
  if (input.uploadedById) {
    const uploader = await prisma.user.findUnique({
      where: { id: input.uploadedById },
      select: { id: true },
    });
    if (!uploader) {
      return res.status(400).json({ error: `Uploader not found: ${input.uploadedById}` });
    }
  }

  const data: Prisma.FileItemUpdateInput = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.type !== undefined) data.type = FTYPE_UI_TO_DB[input.type as FileItem["type"]];
  if (input.size !== undefined) data.size = input.size;
  if (input.sizeBytes !== undefined) data.sizeBytes = input.sizeBytes;
  if (input.url !== undefined) data.url = input.url;
  if (input.profileId !== undefined) {
    data.profile = input.profileId
      ? { connect: { id: input.profileId } }
      : { disconnect: true };
  }
  if (input.uploadedById !== undefined) {
    data.uploadedBy = input.uploadedById
      ? { connect: { id: input.uploadedById } }
      : { disconnect: true };
  }

  try {
    const updated = await prisma.fileItem.update({
      where: { id },
      data,
      include: FILE_INCLUDE,
    });
    return res.status(200).json({ data: serializeFile(updated) });
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "File not found" });
    }
    throw err;
  }
}

// --- DELETE ----------------------------------------------------------------
async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id query parameter is required" });

  try {
    await prisma.fileItem.delete({ where: { id } });
    return res.status(204).end();
  } catch (err) {
    if (isPrismaKnownError(err) && err.code === "P2025") {
      return res.status(404).json({ error: "File not found" });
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
    if (err.code === "P2025") {
      return res.status(404).json({ error: "File not found" });
    }
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  // eslint-disable-next-line no-console
  console.error("[api/files] error:", err);
  return res.status(500).json({ error: message });
}
