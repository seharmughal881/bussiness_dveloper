import type { NextApiRequest, NextApiResponse } from "next";
import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// Lightweight ext → MIME table. Files outside this set fall back to
// application/octet-stream so the browser prompts a download.
const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function safeBasename(name: string): string {
  // The on-disk filename is a `<uuid>.<ext>` we generated ourselves, but if
  // a malicious row got `..` or `/` in `url`, refuse to resolve.
  return name.includes("/") || name.includes("\\") || name.includes("..")
    ? ""
    : name;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const id = typeof req.query.id === "string" ? req.query.id : null;
  if (!id) return res.status(400).json({ error: "id is required" });

  const row = await prisma.fileItem.findUnique({ where: { id } });
  if (!row) return res.status(404).json({ error: "File not found" });

  // Only the `file:` marker prefix indicates a disk-backed upload. Legacy
  // mock rows or externally-hosted URLs (`https://…`) aren't ours to serve.
  if (!row.url || !row.url.startsWith("file:")) {
    return res
      .status(404)
      .json({ error: "File has no downloadable content (legacy or external URL)" });
  }
  const storageName = safeBasename(row.url.slice("file:".length));
  if (!storageName) return res.status(400).json({ error: "Bad storage reference" });

  const storagePath = path.resolve(process.cwd(), "uploads", storageName);

  try {
    const stat = await fs.stat(storagePath);
    const ext = (storageName.split(".").pop() ?? "").toLowerCase();
    res.setHeader("Content-Type", MIME_BY_EXT[ext] ?? "application/octet-stream");
    res.setHeader("Content-Length", String(stat.size));
    // Use the *user-facing* filename for the download prompt, not the uuid.
    const downloadName = row.name.replace(/"/g, "");
    res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
    res.status(200);
    createReadStream(storagePath).pipe(res);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return res.status(404).json({ error: "File missing from storage" });
    }
    // eslint-disable-next-line no-console
    console.error("[api/files/download] error:", err);
    return res.status(500).json({ error: "Failed to stream file" });
  }
}
