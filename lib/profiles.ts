import { z } from "zod";
import {
  Availability as DbAvailability,
  ProfileStatus as DbProfileStatus,
  Prisma,
} from "@prisma/client";
import type { Profile as UiProfile } from "@/lib/types";

// --- Enum mapping (identical UI ↔ DB) -------------------------------------
export const AVAILABILITY_UI_TO_DB: Record<
  UiProfile["availability"],
  DbAvailability
> = {
  Available: "Available",
  Limited: "Limited",
  Booked: "Booked",
};
export const AVAILABILITY_DB_TO_UI: Record<
  DbAvailability,
  UiProfile["availability"]
> = {
  Available: "Available",
  Limited: "Limited",
  Booked: "Booked",
};

export const STATUS_UI_TO_DB: Record<UiProfile["status"], DbProfileStatus> = {
  Active: "Active",
  Inactive: "Inactive",
};
export const STATUS_DB_TO_UI: Record<DbProfileStatus, UiProfile["status"]> = {
  Active: "Active",
  Inactive: "Inactive",
};

const UI_AVAILABILITY: UiProfile["availability"][] = [
  "Available",
  "Limited",
  "Booked",
];
const UI_STATUSES: UiProfile["status"][] = ["Active", "Inactive"];

// --- Validation ------------------------------------------------------------
export const ProfileCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(160),
  nationality: z.string().trim().min(1, "Nationality is required").max(80),
  email: z.string().trim().email("Email must be valid").max(200),
  phone: z.string().trim().max(40).default(""),
  linkedinUrl: z.string().trim().max(500).default(""),
  portfolioUrl: z.string().trim().max(500).default(""),
  skills: z.array(z.string().trim().min(1)).max(50).default([]),
  experienceYears: z.number().int().min(0).max(60).default(0),
  availability: z
    .enum(UI_AVAILABILITY as [string, ...string[]])
    .default("Available"),
  hourlyRate: z.number().int().min(0).max(10_000).default(0),
  timezone: z.string().trim().min(1, "Timezone is required").max(60),
  status: z.enum(UI_STATUSES as [string, ...string[]]).default("Active"),
  notes: z.string().trim().max(2000).optional(),
});

export type ProfileCreateInput = z.infer<typeof ProfileCreateSchema>;

export const ProfileUpdateSchema = ProfileCreateSchema.partial();
export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;

// --- Serialization ---------------------------------------------------------
// Profiles in the UI carry computed pipeline stats that aren't in the DB.
// We compute them from the join `_count` and a couple of grouped counts.
export const PROFILE_INCLUDE = {
  _count: { select: { applications: true, leads: true, interviews: true } },
} satisfies Prisma.ProfileInclude;

type ProfileWithCounts = Prisma.ProfileGetPayload<{
  include: typeof PROFILE_INCLUDE;
}>;

export interface ProfileStats {
  /** Applications with status RecruiterResponded / Screening / Interview / Offer */
  responded: number;
  /** Leads in the Won stage */
  won: number;
}

export function serializeProfile(
  profile: ProfileWithCounts,
  stats: ProfileStats = { responded: 0, won: 0 },
): UiProfile {
  const totalApplications = profile._count.applications;
  const totalLeads = profile._count.leads;
  const totalInterviews = profile._count.interviews;
  const responseRate =
    totalApplications > 0
      ? Math.round((stats.responded / totalApplications) * 100)
      : 0;
  const conversionRate =
    totalLeads > 0 ? Math.round((stats.won / totalLeads) * 100) : 0;

  return {
    id: profile.id,
    name: profile.name,
    nationality: profile.nationality,
    email: profile.email,
    phone: profile.phone,
    linkedinUrl: profile.linkedinUrl,
    portfolioUrl: profile.portfolioUrl,
    skills: profile.skills,
    experienceYears: profile.experienceYears,
    availability: AVAILABILITY_DB_TO_UI[profile.availability],
    hourlyRate: profile.hourlyRate,
    timezone: profile.timezone,
    status: STATUS_DB_TO_UI[profile.status],
    totalApplications,
    totalLeads,
    totalInterviews,
    responseRate,
    conversionRate,
    notes: profile.notes ?? undefined,
  };
}
