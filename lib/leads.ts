import { z } from "zod";
import {
  LeadStage as DbLeadStage,
  LeadPriority as DbLeadPriority,
  Prisma,
} from "@prisma/client";
import type { Lead as UiLead, LeadStage } from "@/lib/types";

// --- Enum mapping ----------------------------------------------------------

export const STAGE_UI_TO_DB: Record<LeadStage, DbLeadStage> = {
  "New Lead": "NewLead",
  Contacted: "Contacted",
  Screening: "Screening",
  "Technical Interview": "TechnicalInterview",
  "Client Interview": "ClientInterview",
  "Final Round": "FinalRound",
  Offer: "Offer",
  Won: "Won",
  Lost: "Lost",
};

export const STAGE_DB_TO_UI: Record<DbLeadStage, LeadStage> = {
  NewLead: "New Lead",
  Contacted: "Contacted",
  Screening: "Screening",
  TechnicalInterview: "Technical Interview",
  ClientInterview: "Client Interview",
  FinalRound: "Final Round",
  Offer: "Offer",
  Won: "Won",
  Lost: "Lost",
};

export const PRIORITY_UI_TO_DB: Record<UiLead["priority"], DbLeadPriority> = {
  Low: "Low",
  Medium: "Medium",
  High: "High",
};

export const PRIORITY_DB_TO_UI: Record<DbLeadPriority, UiLead["priority"]> = {
  Low: "Low",
  Medium: "Medium",
  High: "High",
};

const UI_STAGES = Object.keys(STAGE_UI_TO_DB) as LeadStage[];
const UI_PRIORITIES: UiLead["priority"][] = ["Low", "Medium", "High"];

// --- Validation ------------------------------------------------------------
export const LeadCreateSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(120),
  contactName: z.string().trim().min(1, "Contact name is required").max(160),
  contactEmail: z.string().trim().email("Contact email must be valid").max(200),
  contactPhone: z.string().trim().max(40).optional(),
  profileId: z.string().min(1, "Profile is required"),
  assignedDevId: z.string().optional(),
  stage: z.enum(UI_STAGES as [string, ...string[]]).default("New Lead"),
  priority: z.enum(UI_PRIORITIES as [string, ...string[]]).default("Medium"),
  estimatedValue: z.number().int().nonnegative().default(0),
  tags: z.array(z.string().trim().min(1)).max(30).default([]),
  notes: z.string().trim().max(2000).optional(),
  nextFollowUp: z.string().datetime().optional(),
  lastActivity: z.string().datetime().optional(),
});

export type LeadCreateInput = z.infer<typeof LeadCreateSchema>;

// Update accepts the named fields the route's PATCH advertises plus a few
// general-purpose ones. We do an explicit partial so the caller can null-out
// optional fields like notes/nextFollowUp.
export const LeadUpdateSchema = z
  .object({
    company: z.string().trim().min(1).max(120),
    contactName: z.string().trim().min(1).max(160),
    contactEmail: z.string().trim().email().max(200),
    contactPhone: z.string().trim().max(40).nullable(),
    profileId: z.string().min(1),
    assignedDevId: z.string().nullable(),
    assignedDev: z.string().nullable(), // human-readable name (resolved on the route)
    stage: z.enum(UI_STAGES as [string, ...string[]]),
    priority: z.enum(UI_PRIORITIES as [string, ...string[]]),
    estimatedValue: z.number().int().nonnegative(),
    tags: z.array(z.string().trim().min(1)).max(30),
    notes: z.string().trim().max(2000).nullable(),
    nextFollowUp: z.string().datetime().nullable(),
    lastActivity: z.string().datetime(),
  })
  .partial();

export type LeadUpdateInput = z.infer<typeof LeadUpdateSchema>;

// --- Serialization ---------------------------------------------------------

export const LEAD_INCLUDE = {
  profile: { select: { id: true, name: true } },
  assignedDev: { select: { id: true, name: true, email: true } },
} satisfies Prisma.LeadInclude;

type LeadWithJoins = Prisma.LeadGetPayload<{
  include: typeof LEAD_INCLUDE;
}>;

export function serializeLead(lead: LeadWithJoins): UiLead {
  return {
    id: lead.id,
    company: lead.company,
    contactName: lead.contactName,
    contactEmail: lead.contactEmail,
    contactPhone: lead.contactPhone ?? undefined,
    profileId: lead.profileId,
    profileName: lead.profile?.name ?? "",
    assignedDev: lead.assignedDev?.name ?? lead.assignedDev?.email ?? undefined,
    stage: STAGE_DB_TO_UI[lead.stage],
    priority: PRIORITY_DB_TO_UI[lead.priority],
    estimatedValue: lead.estimatedValue,
    tags: lead.tags,
    lastActivity: lead.lastActivity.toISOString(),
    notes: lead.notes ?? undefined,
    nextFollowUp: lead.nextFollowUp?.toISOString(),
  };
}
