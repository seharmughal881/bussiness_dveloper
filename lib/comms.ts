import { z } from "zod";
import type { CommLog as DbCommLog, Prisma } from "@prisma/client";
import type { CommLog } from "./types";

// --- Enum mirrors ----------------------------------------------------------
// DB enums match the UI strings exactly, so these are identity maps.
const UI_CHANNELS = ["Email", "LinkedIn", "Call", "WhatsApp", "SMS"] as const;
const UI_DIRECTIONS = ["outbound", "inbound"] as const;

export const CHANNEL_UI_TO_DB = Object.fromEntries(
  UI_CHANNELS.map((c) => [c, c]),
) as Record<(typeof UI_CHANNELS)[number], (typeof UI_CHANNELS)[number]>;

export const DIRECTION_UI_TO_DB = Object.fromEntries(
  UI_DIRECTIONS.map((d) => [d, d]),
) as Record<(typeof UI_DIRECTIONS)[number], (typeof UI_DIRECTIONS)[number]>;

// --- Validation ------------------------------------------------------------
export const CommCreateSchema = z.object({
  leadId: z.string().min(1, "leadId is required"),
  channel: z.enum(UI_CHANNELS),
  direction: z.enum(UI_DIRECTIONS),
  subject: z.string().trim().max(200).optional(),
  preview: z.string().trim().min(1, "preview is required").max(2000),
  by: z.string().trim().min(1, "by is required").max(160),
  at: z.string().datetime().optional(),
});
export type CommCreateInput = z.infer<typeof CommCreateSchema>;

// PATCH is unusual for log entries but supported for fixing typos / subject lines.
export const CommUpdateSchema = z.object({
  channel: z.enum(UI_CHANNELS).optional(),
  direction: z.enum(UI_DIRECTIONS).optional(),
  subject: z.string().trim().max(200).nullable().optional(),
  preview: z.string().trim().min(1).max(2000).optional(),
  by: z.string().trim().min(1).max(160).optional(),
  at: z.string().datetime().optional(),
});
export type CommUpdateInput = z.infer<typeof CommUpdateSchema>;

// --- Serialization ---------------------------------------------------------
export function serializeComm(c: DbCommLog): CommLog {
  return {
    id: c.id,
    leadId: c.leadId,
    channel: c.channel,
    direction: c.direction,
    subject: c.subject ?? undefined,
    preview: c.preview,
    at: c.at.toISOString(),
    by: c.by,
  };
}

// Type re-exports so callers don't have to thread Prisma generics.
export type CommWhereInput = Prisma.CommLogWhereInput;
