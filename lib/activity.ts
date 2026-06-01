import { z } from "zod";
import { ActivityType as DbActivityType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ActivityLog as UiActivityLog } from "@/lib/types";

// --- Enum mapping ----------------------------------------------------------
// UI uses snake_case "follow_up" / "linkedin" lowercase; Prisma enums use
// PascalCase identifiers. Translate at the API boundary.

export const TYPE_UI_TO_DB: Record<UiActivityLog["type"], DbActivityType> = {
  application: "Application",
  lead: "Lead",
  interview: "Interview",
  email: "Email",
  linkedin: "Linkedin",
  call: "Call",
  follow_up: "FollowUp",
};

export const TYPE_DB_TO_UI: Record<DbActivityType, UiActivityLog["type"]> = {
  Application: "application",
  Lead: "lead",
  Interview: "interview",
  Email: "email",
  Linkedin: "linkedin",
  Call: "call",
  FollowUp: "follow_up",
};

const UI_TYPES = Object.keys(TYPE_UI_TO_DB) as UiActivityLog["type"][];

// --- Validation ------------------------------------------------------------
const fields = {
  type: z.enum(UI_TYPES as [string, ...string[]]),
  description: z.string().trim().min(1, "Description is required").max(400),
  meta: z.string().trim().max(200),
  userName: z.string().trim().min(1, "User name is required").max(120),
  userId: z.string().min(1),
  at: z.string().datetime(),
};

export const ActivityCreateSchema = z.object({
  ...fields,
  meta: fields.meta.optional(),
  userId: fields.userId.optional(),
  at: fields.at.optional(),
});
export type ActivityCreateInput = z.infer<typeof ActivityCreateSchema>;

// --- Serialization ---------------------------------------------------------
export const ACTIVITY_INCLUDE = {
  user: { select: { id: true, name: true } },
} satisfies Prisma.ActivityLogInclude;

type ActivityWithJoins = Prisma.ActivityLogGetPayload<{
  include: typeof ACTIVITY_INCLUDE;
}>;

export function serializeActivity(row: ActivityWithJoins): UiActivityLog {
  return {
    id: row.id,
    user: row.user?.name ?? row.userName,
    type: TYPE_DB_TO_UI[row.type],
    description: row.description,
    meta: row.meta ?? undefined,
    at: row.at.toISOString(),
  };
}

// --- Emit helper -----------------------------------------------------------
// Fire-and-forget activity emission used by mutation handlers. Failures are
// logged but never bubble up — losing an activity row should not fail the
// underlying mutation.
export async function logActivity(input: {
  type: UiActivityLog["type"];
  description: string;
  meta?: string;
  userName: string;
  userId?: string;
  at?: Date;
}): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        type: TYPE_UI_TO_DB[input.type],
        description: input.description,
        meta: input.meta,
        userName: input.userName,
        userId: input.userId,
        at: input.at,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[logActivity] failed to record activity:", err);
  }
}
