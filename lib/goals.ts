import { z } from "zod";
import {
  GoalPeriod as DbGoalPeriod,
  GoalStatus as DbGoalStatus,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Goal as UiGoal } from "@/lib/types";

// --- Enum mapping ----------------------------------------------------------
export const PERIOD_UI_TO_DB: Record<UiGoal["period"], DbGoalPeriod> = {
  Daily: "Daily",
  Weekly: "Weekly",
  Monthly: "Monthly",
};
export const PERIOD_DB_TO_UI: Record<DbGoalPeriod, UiGoal["period"]> = {
  Daily: "Daily",
  Weekly: "Weekly",
  Monthly: "Monthly",
};

export const STATUS_UI_TO_DB: Record<UiGoal["status"], DbGoalStatus> = {
  "On Track": "OnTrack",
  "At Risk": "AtRisk",
  Behind: "Behind",
  Completed: "Completed",
};
export const STATUS_DB_TO_UI: Record<DbGoalStatus, UiGoal["status"]> = {
  OnTrack: "On Track",
  AtRisk: "At Risk",
  Behind: "Behind",
  Completed: "Completed",
};

const UI_PERIODS: UiGoal["period"][] = ["Daily", "Weekly", "Monthly"];
const UI_STATUSES: UiGoal["status"][] = ["On Track", "At Risk", "Behind", "Completed"];

// --- Validation ------------------------------------------------------------
export const GoalCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(160),
  target: z.number().int().positive("Target must be greater than zero"),
  current: z.number().int().min(0).default(0),
  unit: z.string().trim().min(1, "Unit is required").max(40),
  period: z.enum(UI_PERIODS as [string, ...string[]]),
  owner: z.string().trim().min(1, "Owner is required").max(80),
  dueDate: z.string().datetime(),
  status: z.enum(UI_STATUSES as [string, ...string[]]).default("On Track"),
});
export type GoalCreateInput = z.infer<typeof GoalCreateSchema>;

export const GoalUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  target: z.number().int().positive().optional(),
  current: z.number().int().min(0).optional(),
  unit: z.string().trim().min(1).max(40).optional(),
  period: z.enum(UI_PERIODS as [string, ...string[]]).optional(),
  owner: z.string().trim().min(1).max(80).optional(),
  dueDate: z.string().datetime().optional(),
  status: z.enum(UI_STATUSES as [string, ...string[]]).optional(),
});
export type GoalUpdateInput = z.infer<typeof GoalUpdateSchema>;

// --- Serialization ---------------------------------------------------------
export function serializeGoal(goal: Prisma.GoalGetPayload<true>): UiGoal {
  return {
    id: goal.id,
    title: goal.title,
    target: goal.target,
    current: goal.current,
    unit: goal.unit,
    period: PERIOD_DB_TO_UI[goal.period],
    owner: goal.owner,
    dueDate: goal.dueDate.toISOString(),
    status: STATUS_DB_TO_UI[goal.status],
  };
}

// --- Live progress ---------------------------------------------------------
// Goals like "Apply to 50 jobs daily" should reflect actual application counts,
// not a hand-edited `current` column. We derive progress by inspecting the
// goal's unit string + period window + owner. Units we don't know how to
// derive (emails, LinkedIn messages, calls — typed manually) fall back to
// whatever's stored on the row.

type DerivableUnit = "applications" | "leads" | "interviews";

const UNIT_ALIASES: Record<string, DerivableUnit> = {
  app: "applications",
  apps: "applications",
  application: "applications",
  applications: "applications",
  job: "applications",
  jobs: "applications",
  lead: "leads",
  leads: "leads",
  interview: "interviews",
  interviews: "interviews",
};

function classifyUnit(unit: string): DerivableUnit | null {
  return UNIT_ALIASES[unit.trim().toLowerCase()] ?? null;
}

function periodWindow(period: DbGoalPeriod, now: Date): { from: Date; to: Date } {
  const to = now;
  const from = new Date(now);
  if (period === "Daily") {
    from.setUTCHours(0, 0, 0, 0);
  } else if (period === "Weekly") {
    // ISO week — Monday as start. getUTCDay: Sun=0..Sat=6
    const day = from.getUTCDay();
    const diff = (day + 6) % 7; // days since Monday
    from.setUTCDate(from.getUTCDate() - diff);
    from.setUTCHours(0, 0, 0, 0);
  } else {
    // Monthly
    from.setUTCDate(1);
    from.setUTCHours(0, 0, 0, 0);
  }
  return { from, to };
}

export async function computeLiveProgress(
  goal: Prisma.GoalGetPayload<true>,
): Promise<number | null> {
  const kind = classifyUnit(goal.unit);
  if (!kind) return null;

  const { from, to } = periodWindow(goal.period, new Date());

  // Owner filter: if the goal owner matches a real user's display name, scope
  // the count to that user. Otherwise treat the owner as a team label and
  // count across everyone — e.g. "BD Team" or "Ops" goals.
  const ownerUser = await prisma.user.findFirst({
    where: { name: goal.owner },
    select: { id: true },
  });
  const ownerId = ownerUser?.id;

  if (kind === "applications") {
    return prisma.application.count({
      where: {
        appliedAt: { gte: from, lte: to },
        ...(ownerId ? { appliedById: ownerId } : {}),
      },
    });
  }
  if (kind === "leads") {
    return prisma.lead.count({
      where: {
        createdAt: { gte: from, lte: to },
        ...(ownerId ? { assignedDevId: ownerId } : {}),
      },
    });
  }
  // interviews
  return prisma.interview.count({
    where: {
      createdAt: { gte: from, lte: to },
      ...(ownerId ? { developerId: ownerId } : {}),
    },
  });
}

// Recompute status from live progress. Goals already past due with progress
// below 50% of target slip to Behind; 50–90% At Risk; ≥100% Completed.
// Anything else stays On Track. Stored status is only used as a fallback when
// progress can't be derived (custom units like "emails").
export function deriveStatus(
  goal: Prisma.GoalGetPayload<true>,
  liveCurrent: number,
): UiGoal["status"] {
  if (liveCurrent >= goal.target) return "Completed";
  const ratio = goal.target > 0 ? liveCurrent / goal.target : 0;
  const past = goal.dueDate.getTime() < Date.now();
  if (past && ratio < 0.5) return "Behind";
  if (past || ratio < 0.5) return "At Risk";
  return "On Track";
}
