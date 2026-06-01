import { z } from "zod";
import { FileType as DbFileType, Prisma } from "@prisma/client";
import type { FileItem as UiFileItem } from "@/lib/types";

// --- Enum mapping ----------------------------------------------------------
// UI uses snake_case ("cover_letter", "offer_letter"); Prisma enums are
// PascalCase. Translate at the API boundary.

export const FTYPE_UI_TO_DB: Record<UiFileItem["type"], DbFileType> = {
  resume: "Resume",
  cover_letter: "CoverLetter",
  screenshot: "Screenshot",
  offer_letter: "OfferLetter",
  note: "Note",
};

export const FTYPE_DB_TO_UI: Record<DbFileType, UiFileItem["type"]> = {
  Resume: "resume",
  CoverLetter: "cover_letter",
  Screenshot: "screenshot",
  OfferLetter: "offer_letter",
  Note: "note",
};

const UI_FTYPES = Object.keys(FTYPE_UI_TO_DB) as UiFileItem["type"][];

// --- Validation ------------------------------------------------------------
// `size` is the human-readable string ("182 KB") the legacy mocks used;
// `sizeBytes` is the raw byte count that real uploads will populate.
// Both are optional on create — when missing we default `size` to "—" so
// the UI always has something to render.
const fields = {
  name: z.string().trim().min(1, "Name is required").max(200),
  type: z.enum(UI_FTYPES as [string, ...string[]]),
  size: z.string().trim().max(40),
  sizeBytes: z.number().int().nonnegative(),
  url: z.string().trim().url("URL must be valid").max(1000),
  profileId: z.string().cuid("profileId must be a cuid"),
  uploadedById: z.string().cuid("uploadedById must be a cuid"),
};

export const FileCreateSchema = z.object({
  name: fields.name,
  type: fields.type,
  size: fields.size.default("—"),
  sizeBytes: fields.sizeBytes.optional(),
  url: fields.url.optional(),
  profileId: fields.profileId.optional(),
  uploadedById: fields.uploadedById.optional(),
});
export type FileCreateInput = z.infer<typeof FileCreateSchema>;

export const FileUpdateSchema = z
  .object({
    name: fields.name,
    type: fields.type,
    size: fields.size,
    sizeBytes: fields.sizeBytes.nullable(),
    url: fields.url.nullable(),
    profileId: fields.profileId.nullable(),
    uploadedById: fields.uploadedById.nullable(),
  })
  .partial();
export type FileUpdateInput = z.infer<typeof FileUpdateSchema>;

// --- Serialization ---------------------------------------------------------

export const FILE_INCLUDE = {
  profile: { select: { id: true, name: true } },
  uploadedBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.FileItemInclude;

type FileWithJoins = Prisma.FileItemGetPayload<{
  include: typeof FILE_INCLUDE;
}>;

export function serializeFile(row: FileWithJoins): UiFileItem {
  return {
    id: row.id,
    name: row.name,
    type: FTYPE_DB_TO_UI[row.type],
    profile: row.profile?.name ?? undefined,
    size: row.size,
    uploadedBy: row.uploadedBy?.name ?? row.uploadedBy?.email ?? "—",
    uploadedAt: row.uploadedAt.toISOString(),
  };
}
