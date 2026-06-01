import { z } from "zod";
import {
  InterviewType as DbInterviewType,
  InterviewStatus as DbInterviewStatus,
  Prisma,
} from "@prisma/client";
import type {
  Interview as UiInterview,
  InterviewType,
  InterviewStatus,
  EventAttendee,
  MeetingProvider,
} from "@/lib/types";

// --- Enum mapping (UI ↔ DB are identical for interviews) ---------------------
export const TYPE_UI_TO_DB: Record<InterviewType, DbInterviewType> = {
  Screening: "Screening",
  Technical: "Technical",
  Client: "Client",
  Final: "Final",
};
export const TYPE_DB_TO_UI: Record<DbInterviewType, InterviewType> = {
  Screening: "Screening",
  Technical: "Technical",
  Client: "Client",
  Final: "Final",
};

export const STATUS_UI_TO_DB: Record<InterviewStatus, DbInterviewStatus> = {
  Scheduled: "Scheduled",
  Completed: "Completed",
  Cancelled: "Cancelled",
};
export const STATUS_DB_TO_UI: Record<DbInterviewStatus, InterviewStatus> = {
  Scheduled: "Scheduled",
  Completed: "Completed",
  Cancelled: "Cancelled",
};

const UI_TYPES = Object.keys(TYPE_UI_TO_DB) as InterviewType[];
const UI_STATUSES = Object.keys(STATUS_UI_TO_DB) as InterviewStatus[];

// --- Validation ------------------------------------------------------------
export const InterviewCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  company: z.string().trim().max(160).default(""),
  profileId: z.string().min(1, "Profile is required"),
  developerId: z.string().optional(),
  start: z.string().datetime("start must be ISO-8601"),
  end: z.string().datetime("end must be ISO-8601"),
  meetingLink: z.string().trim().max(500).default(""),
  type: z.enum(UI_TYPES as [string, ...string[]]).default("Screening"),
  round: z.number().int().min(1).max(10).default(1),
  timezone: z.string().trim().min(1, "Timezone is required").max(60),
  status: z.enum(UI_STATUSES as [string, ...string[]]).default("Scheduled"),
  notes: z.string().trim().max(2000).optional(),
  feedback: z.string().trim().max(2000).optional(),
});
export type InterviewCreateInput = z.infer<typeof InterviewCreateSchema>;

// PATCH semantics: every field is optional, and an *omitted* field must parse
// to undefined (not to a default). Calling .partial() on InterviewCreateSchema
// keeps the .default() values, which then look like real edits in the handler
// — clobbering fields the caller never touched. So define the update shape
// explicitly with the same validators minus the defaults.
export const InterviewUpdateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200).optional(),
  company: z.string().trim().max(160).optional(),
  profileId: z.string().min(1).optional(),
  developerId: z.string().nullable().optional(),
  start: z.string().datetime("start must be ISO-8601").optional(),
  end: z.string().datetime("end must be ISO-8601").optional(),
  meetingLink: z.string().trim().max(500).optional(),
  type: z.enum(UI_TYPES as [string, ...string[]]).optional(),
  round: z.number().int().min(1).max(10).optional(),
  timezone: z.string().trim().min(1).max(60).optional(),
  status: z.enum(UI_STATUSES as [string, ...string[]]).optional(),
  notes: z.string().trim().max(2000).optional(),
  feedback: z.string().trim().max(2000).optional(),
});
export type InterviewUpdateInput = z.infer<typeof InterviewUpdateSchema>;

// --- Serialization ---------------------------------------------------------
export const INTERVIEW_INCLUDE = {
  profile: { select: { id: true, name: true } },
  developer: { select: { id: true, name: true, email: true } },
} satisfies Prisma.InterviewInclude;

type InterviewWithJoins = Prisma.InterviewGetPayload<{
  include: typeof INTERVIEW_INCLUDE;
}>;

function detectProvider(link: string): MeetingProvider {
  if (!link) return "none";
  if (link.includes("meet.google.com")) return "google-meet";
  if (link.includes("zoom.us")) return "zoom";
  return "none";
}

function isMeetingProvider(value: unknown): value is MeetingProvider {
  return value === "google-meet" || value === "zoom" || value === "none";
}

export function serializeInterview(iv: InterviewWithJoins): UiInterview {
  return {
    id: iv.id,
    title: iv.title,
    company: iv.company,
    profileName: iv.profile?.name ?? "",
    developer: iv.developer?.name ?? iv.developer?.email ?? "",
    start: iv.start.toISOString(),
    end: iv.end.toISOString(),
    meetingLink: iv.meetingLink,
    type: TYPE_DB_TO_UI[iv.type],
    round: iv.round,
    timezone: iv.timezone,
    status: STATUS_DB_TO_UI[iv.status],
    notes: iv.notes ?? undefined,
    feedback: iv.feedback ?? undefined,
    provider: isMeetingProvider(iv.provider) ? iv.provider : detectProvider(iv.meetingLink),
    attendees: (iv.attendees as EventAttendee[] | null) ?? undefined,
    externalId: iv.externalId ?? undefined,
    externalEtag: iv.externalEtag ?? undefined,
    lastSyncedAt: iv.lastSyncedAt?.toISOString(),
    createdAt: iv.createdAt.toISOString(),
    updatedAt: iv.updatedAt.toISOString(),
  };
}
