import { NotificationType as DbNotificationType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { NotificationItem } from "@/lib/types";

// --- Enum mapping ----------------------------------------------------------
// Duplicated from lib/mappers.ts on purpose — keep this file self-contained so
// notifyEvent() callers don't have to know which mapper file owns the table.

export const NTYPE_UI_TO_DB: Record<NotificationItem["type"], DbNotificationType> = {
  interview: "Interview",
  lead: "Lead",
  goal: "Goal",
  system: "System",
  follow_up: "FollowUp",
};

// --- Emit helper -----------------------------------------------------------
// Fire-and-forget notification creation. Failures are logged but never bubble.
// Pass `userId: undefined` for a broadcast notification (visible to everyone).
export async function notifyEvent(input: {
  type: NotificationItem["type"];
  title: string;
  body: string;
  userId?: string;
  at?: Date;
}): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        type: NTYPE_UI_TO_DB[input.type],
        title: input.title,
        body: input.body,
        userId: input.userId,
        at: input.at,
      },
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[notifyEvent] failed to record notification:", err);
  }
}
