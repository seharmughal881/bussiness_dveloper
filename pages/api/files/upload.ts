import type { NextApiRequest, NextApiResponse } from "next";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireRole, type Role } from "@/lib/api-guards";
import { logActivity } from "@/lib/activity";
import { FILE_INCLUDE, FTYPE_UI_TO_DB, serializeFile } from "@/lib/files";
import type { FileItem } from "@/lib/types";

// Multipart parsing would pull in a new dep; for now we accept JSON with the
// file body as base64. 7.5MB raw ≈ 10MB base64, fine for resumes / screenshots.
export const config = {
  api: { bodyParser: { sizeLimit: "10mb" } },
};

const WRITE_ROLES: ReadonlyArray<Role> = ["super_admin", "admin", "bd"];

// File names users provide may contain `/`, `..`, or NULs. Normalize to a safe
// basename and strip anything that isn't alphanumeric / dash / dot / underscore
// so the human-readable name we store can't be confused with a path.
function safeName(input: string): string {
  const base = path.basename(input);
  const cleaned = base.replace(/[^\w.\-]/g, "_");
  return cleaned.length === 0 ? "file" : cleaned.slice(0, 200);
}

function extFromName(name: string): string {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(name);
  return m ? m[1].toLowerCase() : "bin";
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const UI_FTYPES: FileItem["type"][] = [
  "resume",
  "cover_letter",
  "screenshot",
  "offer_letter",
  "note",
];

const UploadSchema = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.enum(UI_FTYPES as [string, ...string[]]),
  profileId: z.string().min(1).optional(),
  // The file body, base64-encoded. Required.
  contentBase64: z.string().min(1, "contentBase64 is required"),
});

// Hard cap on decoded size (5MB). Don't rely on Next's bodyParser sizeLimit
// alone — that limits the JSON envelope, not the decoded payload.
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });
  if (!requireRole(session, res, WRITE_ROLES)) return;

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const parsed = UploadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Validation failed", issues: parsed.error.issues });
  }
  const input = parsed.data;

  if (input.profileId) {
    const profile = await prisma.profile.findUnique({
      where: { id: input.profileId },
      select: { id: true },
    });
    if (!profile) {
      return res.status(400).json({ error: `Profile not found: ${input.profileId}` });
    }
  }

  // Decode and size-check before touching disk.
  let buffer: Buffer;
  try {
    buffer = Buffer.from(input.contentBase64, "base64");
  } catch {
    return res.status(400).json({ error: "contentBase64 is not valid base64" });
  }
  if (buffer.length === 0) {
    return res.status(400).json({ error: "File is empty" });
  }
  if (buffer.length > MAX_FILE_BYTES) {
    return res
      .status(413)
      .json({ error: `File exceeds ${MAX_FILE_BYTES} byte limit` });
  }

  // Write to <repo>/uploads/<uuid>.<ext>. The uuid keeps the on-disk name
  // opaque (users can't enumerate / guess each other's files just from the
  // filename pattern).
  const cleanedName = safeName(input.name);
  const ext = extFromName(cleanedName);
  const storageId = randomUUID();
  const uploadsDir = path.resolve(process.cwd(), "uploads");
  const storagePath = path.join(uploadsDir, `${storageId}.${ext}`);
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(storagePath, buffer);

  const actor = session.user as { id: string; name?: string | null; email?: string | null };

  // Write the FileItem with a *storage path* in `url` — the download endpoint
  // resolves it back to disk. We don't store the absolute path so the row
  // survives a move of the project directory.
  try {
    const created = await prisma.fileItem.create({
      data: {
        name: cleanedName,
        type: FTYPE_UI_TO_DB[input.type as FileItem["type"]],
        size: humanSize(buffer.length),
        sizeBytes: buffer.length,
        // Marker prefix so the download endpoint can distinguish disk-backed
        // files from legacy mock rows where `url` was a placeholder string.
        url: `file:${storageId}.${ext}`,
        profileId: input.profileId,
        uploadedById: actor.id,
      },
      include: FILE_INCLUDE,
    });

    await logActivity({
      type: input.type === "note" ? "follow_up" : "application",
      description: `Uploaded file '${created.name}'`,
      meta: created.profile?.name ? `for ${created.profile.name}` : undefined,
      userName: actor.name || actor.email || "Someone",
      userId: actor.id,
    });

    return res.status(201).json({ data: serializeFile(created) });
  } catch (err) {
    // Failed DB insert after writing to disk — clean up so we don't accumulate
    // orphaned blobs.
    await fs.unlink(storagePath).catch(() => {});
    // eslint-disable-next-line no-console
    console.error("[api/files/upload] error:", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return res.status(500).json({ error: message });
  }
}
