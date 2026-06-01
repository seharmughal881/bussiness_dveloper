/**
 * Translation between the Prisma enum values (PascalCase, no spaces — required
 * for valid identifiers) and the human-readable strings the UI and existing
 * API contract use ("New Lead", "Recruiter Responded", etc.).
 *
 * Whenever an API route is migrated from lib/mock to Prisma, run the records
 * through the {@link toLead}/{@link toApplication}/… converters so the
 * response shape stays identical to what lib/api.ts already expects.
 */
import type {
  ActivityLog as DbActivityLog,
  ActivityType as DbActivityType,
  Application as DbApplication,
  ApplicationStatus as DbApplicationStatus,
  CommLog as DbCommLog,
  FileItem as DbFileItem,
  FileType as DbFileType,
  Lead as DbLead,
  LeadStage as DbLeadStage,
  Notification as DbNotification,
  NotificationType as DbNotificationType,
  Profile as DbProfile,
  User as DbUser,
} from "@prisma/client";
import type {
  ActivityLog,
  Application,
  ApplicationStatus,
  CommLog,
  FileItem,
  Lead,
  LeadStage,
  NotificationItem,
} from "./types";

const APP_STATUS_DB_TO_UI: Record<DbApplicationStatus, ApplicationStatus> = {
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

const APP_STATUS_UI_TO_DB = invert(APP_STATUS_DB_TO_UI);

const LEAD_STAGE_DB_TO_UI: Record<DbLeadStage, LeadStage> = {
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

const LEAD_STAGE_UI_TO_DB = invert(LEAD_STAGE_DB_TO_UI);

function invert<K extends string, V extends string>(o: Record<K, V>): Record<V, K> {
  const out = {} as Record<V, K>;
  for (const k in o) out[o[k]] = k;
  return out;
}

export const appStatusToUi = (s: DbApplicationStatus) => APP_STATUS_DB_TO_UI[s];
export const appStatusToDb = (s: string): DbApplicationStatus | undefined =>
  APP_STATUS_UI_TO_DB[s as ApplicationStatus];

export const leadStageToUi = (s: DbLeadStage) => LEAD_STAGE_DB_TO_UI[s];
export const leadStageToDb = (s: string): DbLeadStage | undefined =>
  LEAD_STAGE_UI_TO_DB[s as LeadStage];

type LeadWithRelations = DbLead & {
  profile: Pick<DbProfile, "id" | "name">;
  assignedDev: Pick<DbUser, "id" | "name"> | null;
};

export function toLead(l: LeadWithRelations): Lead {
  return {
    id: l.id,
    company: l.company,
    contactName: l.contactName,
    contactEmail: l.contactEmail,
    contactPhone: l.contactPhone ?? undefined,
    profileId: l.profileId,
    profileName: l.profile.name,
    assignedDev: l.assignedDev?.name ?? undefined,
    stage: LEAD_STAGE_DB_TO_UI[l.stage],
    priority: l.priority,
    estimatedValue: l.estimatedValue,
    tags: l.tags,
    lastActivity: l.lastActivity.toISOString(),
    notes: l.notes ?? undefined,
    nextFollowUp: l.nextFollowUp?.toISOString(),
  };
}

// --- Activity / Notifications / Files / Comms ----------------------------

const ACTIVITY_TYPE_DB_TO_UI: Record<DbActivityType, ActivityLog["type"]> = {
  Application: "application",
  Lead: "lead",
  Interview: "interview",
  Email: "email",
  Linkedin: "linkedin",
  Call: "call",
  FollowUp: "follow_up",
};
const ACTIVITY_TYPE_UI_TO_DB = invert(ACTIVITY_TYPE_DB_TO_UI);

export const activityTypeToDb = (s: string): DbActivityType | undefined =>
  ACTIVITY_TYPE_UI_TO_DB[s as ActivityLog["type"]];

const NOTIFICATION_TYPE_DB_TO_UI: Record<DbNotificationType, NotificationItem["type"]> = {
  Interview: "interview",
  Lead: "lead",
  Goal: "goal",
  System: "system",
  FollowUp: "follow_up",
};
const NOTIFICATION_TYPE_UI_TO_DB = invert(NOTIFICATION_TYPE_DB_TO_UI);

export const notificationTypeToDb = (s: string): DbNotificationType | undefined =>
  NOTIFICATION_TYPE_UI_TO_DB[s as NotificationItem["type"]];

const FILE_TYPE_DB_TO_UI: Record<DbFileType, FileItem["type"]> = {
  Resume: "resume",
  CoverLetter: "cover_letter",
  Screenshot: "screenshot",
  OfferLetter: "offer_letter",
  Note: "note",
};
const FILE_TYPE_UI_TO_DB = invert(FILE_TYPE_DB_TO_UI);

export const fileTypeToDb = (s: string): DbFileType | undefined =>
  FILE_TYPE_UI_TO_DB[s as FileItem["type"]];

type ActivityWithUser = DbActivityLog & {
  user: Pick<DbUser, "id" | "name"> | null;
};

export function toActivityLog(a: ActivityWithUser): ActivityLog {
  return {
    id: a.id,
    user: a.userName,
    type: ACTIVITY_TYPE_DB_TO_UI[a.type],
    description: a.description,
    meta: a.meta ?? undefined,
    at: a.at.toISOString(),
  };
}

export function toNotification(n: DbNotification): NotificationItem {
  return {
    id: n.id,
    title: n.title,
    body: n.body,
    type: NOTIFICATION_TYPE_DB_TO_UI[n.type],
    read: n.read,
    at: n.at.toISOString(),
  };
}

export function toCommLog(c: DbCommLog): CommLog {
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

type FileWithRelations = DbFileItem & {
  profile: Pick<DbProfile, "id" | "name"> | null;
  uploadedBy: Pick<DbUser, "id" | "name"> | null;
};

export function toFileItem(f: FileWithRelations): FileItem {
  return {
    id: f.id,
    name: f.name,
    type: FILE_TYPE_DB_TO_UI[f.type],
    profile: f.profile?.name ?? undefined,
    size: f.size,
    uploadedBy: f.uploadedBy?.name ?? "—",
    uploadedAt: f.uploadedAt.toISOString(),
  };
}

type ApplicationWithRelations = DbApplication & {
  profile: Pick<DbProfile, "id" | "name">;
  appliedBy: Pick<DbUser, "id" | "name"> | null;
};

export function toApplication(a: ApplicationWithRelations): Application {
  return {
    id: a.id,
    company: a.company,
    jobTitle: a.jobTitle,
    portal: a.portal,
    jobUrl: a.jobUrl,
    profileId: a.profileId,
    profileName: a.profile.name,
    appliedBy: a.appliedBy?.name ?? "—",
    appliedAt: a.appliedAt.toISOString(),
    location: a.location,
    workMode: a.workMode,
    salary: a.salary,
    techStack: a.techStack,
    status: APP_STATUS_DB_TO_UI[a.status],
    notes: a.notes ?? undefined,
  };
}
