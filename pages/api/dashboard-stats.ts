import type { NextApiRequest, NextApiResponse } from "next";
import { Prisma, ApplicationStatus, InterviewStatus, LeadStage, ActivityType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

const LEADERBOARD_WINDOW_DAYS = 7;
const LEADERBOARD_LIMIT = 5;
const APP_LIKE_TYPES: ActivityType[] = [ActivityType.Application];
const LEAD_LIKE_TYPES: ActivityType[] = [ActivityType.Lead];

interface LeaderboardEntry {
  id: string;
  name: string;
  role: string;
  apps: number;
  leads: number;
  trend: number; // % delta vs the prior window of the same length
}

// Aggregates ActivityLog entries per user over a rolling window and merges in
// User.role / User.name so the dashboard table has everything it needs in one
// payload. Anonymous (userId IS NULL) rows don't count.
async function buildLeaderboard(): Promise<LeaderboardEntry[]> {
  const now = new Date();
  const windowMs = LEADERBOARD_WINDOW_DAYS * 86400000;
  const currentStart = new Date(now.getTime() - windowMs);
  const priorStart = new Date(now.getTime() - windowMs * 2);

  const [appGroups, leadGroups, priorTotals] = await Promise.all([
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: { at: { gte: currentStart }, type: { in: APP_LIKE_TYPES }, userId: { not: null } },
      _count: { _all: true },
    }),
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: { at: { gte: currentStart }, type: { in: LEAD_LIKE_TYPES }, userId: { not: null } },
      _count: { _all: true },
    }),
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: {
        at: { gte: priorStart, lt: currentStart },
        type: { in: [...APP_LIKE_TYPES, ...LEAD_LIKE_TYPES] },
        userId: { not: null },
      },
      _count: { _all: true },
    }),
  ]);

  const apps = new Map<string, number>();
  const leads = new Map<string, number>();
  const prior = new Map<string, number>();
  for (const g of appGroups) if (g.userId) apps.set(g.userId, g._count._all);
  for (const g of leadGroups) if (g.userId) leads.set(g.userId, g._count._all);
  for (const g of priorTotals) if (g.userId) prior.set(g.userId, g._count._all);

  const userIds = new Set<string>([...apps.keys(), ...leads.keys()]);
  if (userIds.size === 0) return [];

  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(userIds) } },
    select: { id: true, name: true, email: true, role: true },
  });

  return users
    .map((u) => {
      const a = apps.get(u.id) ?? 0;
      const l = leads.get(u.id) ?? 0;
      const total = a + l;
      const priorTotal = prior.get(u.id) ?? 0;
      // % change vs prior window. When the prior window was empty, treat any
      // current activity as +100% rather than dividing by zero.
      const trend =
        priorTotal === 0
          ? total > 0
            ? 100
            : 0
          : Math.round(((total - priorTotal) / priorTotal) * 100);
      return {
        id: u.id,
        name: u.name ?? u.email ?? "Unknown",
        role: u.role,
        apps: a,
        leads: l,
        trend,
      };
    })
    .sort((x, y) => y.apps + y.leads - (x.apps + x.leads))
    .slice(0, LEADERBOARD_LIMIT);
}

// ---------------------------------------------------------------------------
// Status buckets
//
// KPI "responseRate" and "upcoming interviews" use a tighter definition than
// the funnel stages — we deliberately keep these arrays self-contained so the
// KPI strip and the funnel can evolve independently.
// ---------------------------------------------------------------------------
const RESPONDED_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.RecruiterResponded,
  ApplicationStatus.ScreeningScheduled,
  ApplicationStatus.InterviewScheduled,
  ApplicationStatus.OfferReceived,
];
const INTERVIEW_PIPELINE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.ScreeningScheduled,
  ApplicationStatus.InterviewScheduled,
];

// Funnel stage definitions. Each stage is a strict subset of the one above
// it — i.e. counts decrease (or stay equal) as you move down the funnel.
// "Applied" is intentionally *every* row (including Rejected/Ghosted) since
// those candidates did still apply.
const FUNNEL_APPLIED: ApplicationStatus[] = [
  ApplicationStatus.Applied,
  ApplicationStatus.Viewed,
  ApplicationStatus.RecruiterResponded,
  ApplicationStatus.ScreeningScheduled,
  ApplicationStatus.InterviewScheduled,
  ApplicationStatus.OfferReceived,
  ApplicationStatus.Closed,
  ApplicationStatus.Rejected,
  ApplicationStatus.Ghosted,
];
const FUNNEL_VIEWED_RESPONDED: ApplicationStatus[] = [
  ApplicationStatus.Viewed,
  ApplicationStatus.RecruiterResponded,
  ApplicationStatus.ScreeningScheduled,
  ApplicationStatus.InterviewScheduled,
  ApplicationStatus.OfferReceived,
  ApplicationStatus.Closed,
];
const FUNNEL_SCREENING: ApplicationStatus[] = [
  ApplicationStatus.ScreeningScheduled,
  ApplicationStatus.InterviewScheduled,
  ApplicationStatus.OfferReceived,
  ApplicationStatus.Closed,
];
const FUNNEL_INTERVIEW: ApplicationStatus[] = [
  ApplicationStatus.InterviewScheduled,
  ApplicationStatus.OfferReceived,
  ApplicationStatus.Closed,
];
const FUNNEL_OFFER: ApplicationStatus[] = [
  ApplicationStatus.OfferReceived,
  ApplicationStatus.Closed,
];

// portalPerf "response" column — anyone who responded or moved further along
// the pipeline (including Closed, which represents a finished engagement).
const PORTAL_RESPONSE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.RecruiterResponded,
  ApplicationStatus.ScreeningScheduled,
  ApplicationStatus.InterviewScheduled,
  ApplicationStatus.OfferReceived,
  ApplicationStatus.Closed,
];

const APPS_PER_DAY_WINDOW = 14;
const PORTAL_PERF_LIMIT = 8;

interface DayBucket {
  day: string; // YYYY-MM-DD (UTC)
  apps: number;
  leads: number;
}

/**
 * UTC midnight that is `daysBack` whole days before the current UTC instant.
 * Using UTC keeps day boundaries deterministic across server restarts in
 * different TZs (Postgres also stores timestamps in UTC).
 */
function utcMidnightDaysAgo(daysBack: number): Date {
  const now = new Date();
  return new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - daysBack,
    0, 0, 0, 0,
  ));
}

/** Format a Date as YYYY-MM-DD in UTC. */
function utcDayKey(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Merge two day-bucketed raw-SQL results into a dense 14-day window so the
 * dashboard chart never has gaps. The DB returns only days with rows; we
 * zero-fill the missing ones here.
 */
function buildAppsPerDay(
  appRows: { day: Date; count: bigint | number }[],
  leadRows: { day: Date; count: bigint | number }[],
): DayBucket[] {
  const window: DayBucket[] = [];
  const indexByKey = new Map<string, number>();
  // Build oldest -> newest so the chart reads left-to-right chronologically.
  for (let i = APPS_PER_DAY_WINDOW - 1; i >= 0; i--) {
    const key = utcDayKey(utcMidnightDaysAgo(i));
    indexByKey.set(key, window.length);
    window.push({ day: key, apps: 0, leads: 0 });
  }
  for (const row of appRows) {
    const idx = indexByKey.get(utcDayKey(row.day));
    if (idx !== undefined) window[idx].apps = Number(row.count);
  }
  for (const row of leadRows) {
    const idx = indexByKey.get(utcDayKey(row.day));
    if (idx !== undefined) window[idx].leads = Number(row.count);
  }
  return window;
}

interface FunnelGroupRow {
  status: ApplicationStatus;
  _count: { _all: number };
}

/**
 * Bucket the per-status groupBy result into the five canonical funnel stages.
 * Each stage is the sum of counts for every status in its membership set.
 */
function buildFunnel(rows: FunnelGroupRow[]): { stage: string; value: number }[] {
  const byStatus = new Map<ApplicationStatus, number>();
  for (const r of rows) byStatus.set(r.status, r._count._all);
  const sumOf = (statuses: ApplicationStatus[]) =>
    statuses.reduce((acc, s) => acc + (byStatus.get(s) ?? 0), 0);
  return [
    { stage: "Applied", value: sumOf(FUNNEL_APPLIED) },
    { stage: "Viewed/Responded", value: sumOf(FUNNEL_VIEWED_RESPONDED) },
    { stage: "Screening", value: sumOf(FUNNEL_SCREENING) },
    { stage: "Interview", value: sumOf(FUNNEL_INTERVIEW) },
    { stage: "Offer", value: sumOf(FUNNEL_OFFER) },
  ];
}

interface PortalGroupRow {
  portal: string;
  _count: { _all: number };
}

/**
 * Merge two portal groupBy results — total apps and "responded or further"
 * apps — into a sorted top-N list for the dashboard table.
 */
function buildPortalPerf(
  totals: PortalGroupRow[],
  responses: PortalGroupRow[],
): { portal: string; apps: number; response: number }[] {
  const responseByPortal = new Map<string, number>();
  for (const r of responses) responseByPortal.set(r.portal, r._count._all);
  return totals
    .map((row) => ({
      portal: row.portal,
      apps: row._count._all,
      response: responseByPortal.get(row.portal) ?? 0,
    }))
    .sort((a, b) => b.apps - a.apps)
    .slice(0, PORTAL_PERF_LIMIT);
}

export default async function handler(_req: NextApiRequest, res: NextApiResponse) {
  const session = await auth(_req, res);
  if (!session?.user) return res.status(401).json({ error: "Unauthorized" });

  try {
    const now = new Date();
    // Inclusive lower bound for the 14-day chart window. We want to include
    // today + the previous 13 UTC days, so subtract (window - 1) days.
    const windowStart = utcMidnightDaysAgo(APPS_PER_DAY_WINDOW - 1);

    const [
      // KPI scalars
      totalApps,
      responded,
      interviews,
      offers,
      totalLeads,
      wonLeads,
      leadValueAgg,
      upcomingInterviews,
      bdMembers,

      // Funnel: one groupBy, bucketed in JS.
      funnelGroups,

      // appsPerDay: two raw SQL day-truncations.
      appDayRows,
      leadDayRows,

      // portalPerf: two groupBys merged.
      portalTotals,
      portalResponses,
    ] = await Promise.all([
      prisma.application.count(),
      prisma.application.count({ where: { status: { in: RESPONDED_STATUSES } } }),
      prisma.application.count({
        where: { status: { in: INTERVIEW_PIPELINE_STATUSES } },
      }),
      prisma.application.count({
        where: { status: ApplicationStatus.OfferReceived },
      }),
      prisma.lead.count(),
      prisma.lead.count({ where: { stage: LeadStage.Won } }),
      prisma.lead.aggregate({ _sum: { estimatedValue: true } }),
      prisma.interview.count({
        where: { status: InterviewStatus.Scheduled, start: { gte: now } },
      }),
      prisma.user.count({ where: { role: { in: ["bd", "admin"] } } }),

      prisma.application.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),

      // Postgres stores timestamps in UTC; date_trunc('day', ts) therefore
      // produces UTC midnight buckets, matching utcDayKey above.
      prisma.$queryRaw<{ day: Date; count: bigint }[]>(Prisma.sql`
        SELECT date_trunc('day', "appliedAt") AS day, COUNT(*)::bigint AS count
        FROM "Application"
        WHERE "appliedAt" >= ${windowStart}
        GROUP BY 1
      `),
      prisma.$queryRaw<{ day: Date; count: bigint }[]>(Prisma.sql`
        SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS count
        FROM "Lead"
        WHERE "createdAt" >= ${windowStart}
        GROUP BY 1
      `),

      prisma.application.groupBy({
        by: ["portal"],
        _count: { _all: true },
      }),
      prisma.application.groupBy({
        by: ["portal"],
        where: { status: { in: PORTAL_RESPONSE_STATUSES } },
        _count: { _all: true },
      }),
    ]);

    const responseRate = totalApps > 0 ? Math.round((responded / totalApps) * 100) : 0;
    const winRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 100) : 0;
    const leadValue = leadValueAgg._sum.estimatedValue ?? 0;

    // Leaderboard pulls from a separate table (ActivityLog) so it runs after
    // the main Promise.all rather than alongside it — keeps the parallel
    // batch focused on the per-Application aggregates.
    const leaderboard = await buildLeaderboard();

    return res.status(200).json({
      kpis: {
        totalApps,
        responseRate,
        interviews,
        offers,
        totalLeads,
        leadValue,
        winRate,
        upcomingInterviews,
        teamSize: bdMembers,
      },
      appsPerDay: buildAppsPerDay(appDayRows, leadDayRows),
      funnel: buildFunnel(funnelGroups),
      portalPerf: buildPortalPerf(portalTotals, portalResponses),
      leaderboard,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    // eslint-disable-next-line no-console
    console.error("[api/dashboard-stats] error:", err);
    return res.status(500).json({ error: message });
  }
}
