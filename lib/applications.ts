import { z } from "zod";
import {
  ApplicationStatus as DbApplicationStatus,
  WorkMode as DbWorkMode,
  Prisma,
} from "@prisma/client";
import type { Application as UiApplication, ApplicationStatus } from "@/lib/types";

// --- Enum mapping ----------------------------------------------------------
// The UI uses human-readable strings with spaces ("Recruiter Responded").
// Prisma enums can't contain spaces, so we translate at the API boundary.

export const STATUS_UI_TO_DB: Record<ApplicationStatus, DbApplicationStatus> = {
  "Applied": "Applied",
  "Viewed": "Viewed",
  "Recruiter Responded": "RecruiterResponded",
  "Screening Scheduled": "ScreeningScheduled",
  "Interview Scheduled": "InterviewScheduled",
  "Rejected": "Rejected",
  "Offer Received": "OfferReceived",
  "Closed": "Closed",
  "Ghosted": "Ghosted",
};

export const STATUS_DB_TO_UI: Record<DbApplicationStatus, ApplicationStatus> = {
  Applied: "Applied",
  Viewed: "Viewed",
  RecruiterResponded: "Recruiter Responded",
  ScreeningScheduled: "Screening Scheduled",
  InterviewScheduled: "Interview Scheduled",
  Rejected: "Rejected",
  OfferReceived: "Offer Received",
  Closed: "Closed",
  Ghosted: "Ghosted",
};

const UI_STATUSES = Object.keys(STATUS_UI_TO_DB) as ApplicationStatus[];
const UI_WORK_MODES: UiApplication["workMode"][] = ["Remote", "Hybrid", "Onsite"];

// --- Validation ------------------------------------------------------------
// Field-level schemas without defaults — the update path needs to distinguish
// "field was omitted" from "field was sent as empty/default".
const fields = {
  company: z.string().trim().min(1, "Company is required").max(120),
  jobTitle: z.string().trim().min(1, "Job title is required").max(160),
  portal: z.string().trim().min(1, "Portal is required").max(60),
  jobUrl: z.string().trim().url("Job URL must be a valid URL").max(500),
  profileId: z.string().min(1, "Profile is required"),
  location: z.string().trim().min(1, "Location is required").max(120),
  workMode: z.enum(UI_WORK_MODES as [string, ...string[]]),
  salary: z.string().trim().max(60),
  techStack: z.array(z.string().trim().min(1)).max(20),
  status: z.enum(UI_STATUSES as [string, ...string[]]),
  notes: z.string().trim().max(2000),
  appliedAt: z.string().datetime(),
};

export const ApplicationCreateSchema = z.object({
  ...fields,
  // Create allows these to be omitted and fills sensible defaults.
  salary: fields.salary.default(""),
  techStack: fields.techStack.default([]),
  status: fields.status.default("Applied"),
  notes: fields.notes.optional(),
  appliedAt: fields.appliedAt.optional(),
});
export type ApplicationCreateInput = z.infer<typeof ApplicationCreateSchema>;

// Update path: every field is optional, no defaults — so omitting a field
// leaves it untouched in the database. id comes from the query string.
export const ApplicationUpdateSchema = z.object({
  company: fields.company.optional(),
  jobTitle: fields.jobTitle.optional(),
  portal: fields.portal.optional(),
  jobUrl: fields.jobUrl.optional(),
  profileId: fields.profileId.optional(),
  location: fields.location.optional(),
  workMode: fields.workMode.optional(),
  salary: fields.salary.optional(),
  techStack: fields.techStack.optional(),
  status: fields.status.optional(),
  notes: fields.notes.optional(),
  appliedAt: fields.appliedAt.optional(),
});
export type ApplicationUpdateInput = z.infer<typeof ApplicationUpdateSchema>;

// --- Duplicate detection ---------------------------------------------------
// "Same profile + same company + same job title (case-insensitive)" is treated
// as a duplicate. We use Prisma's `mode: insensitive` so this works on Postgres
// without storing a denormalized key.
export function duplicateWhere(input: {
  profileId: string;
  company: string;
  jobTitle: string;
  excludeId?: string;
}): Prisma.ApplicationWhereInput {
  return {
    profileId: input.profileId,
    company: { equals: input.company.trim(), mode: "insensitive" },
    jobTitle: { equals: input.jobTitle.trim(), mode: "insensitive" },
    ...(input.excludeId ? { NOT: { id: input.excludeId } } : {}),
  };
}

// --- Serialization ---------------------------------------------------------
// Maps a Prisma row (with profile + appliedBy joined) to the shape the UI expects.
type AppWithJoins = Prisma.ApplicationGetPayload<{
  include: {
    profile: { select: { id: true; name: true } };
    appliedBy: { select: { id: true; name: true; email: true } };
  };
}>;

export function serializeApplication(app: AppWithJoins): UiApplication {
  return {
    id: app.id,
    company: app.company,
    jobTitle: app.jobTitle,
    portal: app.portal,
    jobUrl: app.jobUrl,
    profileId: app.profileId,
    profileName: app.profile?.name ?? "",
    appliedBy: app.appliedBy?.name ?? app.appliedBy?.email ?? "",
    appliedAt: app.appliedAt.toISOString(),
    location: app.location,
    workMode: app.workMode as UiApplication["workMode"],
    salary: app.salary,
    techStack: app.techStack,
    status: STATUS_DB_TO_UI[app.status],
    notes: app.notes ?? undefined,
  };
}

export const APP_INCLUDE = {
  profile: { select: { id: true, name: true } },
  appliedBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.ApplicationInclude;
