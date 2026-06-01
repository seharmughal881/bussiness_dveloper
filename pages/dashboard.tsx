import { useState } from "react";
import Head from "next/head";
import {
  Briefcase,
  Users,
  Calendar,
  Award,
  Download,
  ExternalLink,
  TrendingUp,
  Trophy,
  Mail,
  Link2,
  Send,
  ClipboardList,
  PhoneCall,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { MainLayout } from "@/components/layout/MainLayout";
import { withAuth } from "@/lib/withAuth";

export const getServerSideProps = withAuth();
import {
  Card,
  CardHeader,
  CardBody,
  CardTitle,
  CardSub,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Progress } from "@/components/ui/Progress";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
// CURRENT_USER and TEAM/ACTIVITY are no longer imported — the dashboard now
// pulls the leaderboard from /api/dashboard-stats, recent activity from
// /api/activity, and the greeting from the NextAuth session.
import { relativeTime, formatNumber } from "@/lib/utils";
import type { ActivityLog } from "@/lib/types";
import { useApi } from "@/lib/api";

interface DashboardStats {
  kpis: {
    totalApps: number;
    responseRate: number;
    interviews: number;
    offers: number;
    totalLeads: number;
    leadValue: number;
    winRate: number;
    upcomingInterviews: number;
    teamSize: number;
  };
  appsPerDay: { day: string; apps: number; leads: number }[];
  funnel: { stage: string; value: number }[];
  portalPerf: { portal: string; apps: number; response: number }[];
  // Top BD performers — count of applications + leads logged in the last 7
  // days, derived from ActivityLog grouped by user.
  leaderboard: {
    id: string;
    name: string;
    role: string;
    apps: number;
    leads: number;
    trend: number;
  }[];
}

// Empty placeholder so charts render zero-state cleanly while the request
// is in flight, instead of crashing on `undefined` data.
const EMPTY_STATS: DashboardStats = {
  kpis: { totalApps: 0, responseRate: 0, interviews: 0, offers: 0, totalLeads: 0, leadValue: 0, winRate: 0, upcomingInterviews: 0, teamSize: 0 },
  appsPerDay: [],
  funnel: [],
  portalPerf: [],
  leaderboard: [],
};

const CHART_TOOLTIP = {
  background: "var(--color-bg-elev)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--color-fg)",
} as const;

const FUNNEL_COLORS = ["#0d7377", "#14a8a3", "#2cc0bb", "#5cd9d3", "#94ebe7", "#c9f5f3"];

const ACTIVITY_ICONS: Record<ActivityLog["type"], React.ComponentType<{ className?: string }>> = {
  application: Briefcase,
  lead: Users,
  interview: Calendar,
  email: Mail,
  linkedin: Link2,
  call: PhoneCall,
  follow_up: ClipboardList,
};

const ACTIVITY_TONES: Record<ActivityLog["type"], string> = {
  application: "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200",
  lead: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  interview: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  email: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
  linkedin: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  call: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  follow_up: "bg-pink-50 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300",
};

interface ActivityListResponse {
  data: ActivityLog[];
}

interface DashboardPageProps {
  session: { user?: { name?: string | null; email?: string | null } };
}

export default function DashboardPage({ session }: DashboardPageProps) {
  const [range, setRange] = useState("Last 7 days");

  const fullName = session?.user?.name ?? session?.user?.email ?? "there";
  const greetingFirstName = fullName.split(" ")[0].split("@")[0];

  // Live dashboard stats from /api/dashboard-stats (all Prisma-backed). On
  // first paint we use EMPTY_STATS so charts render zero-state without
  // crashing; the real data fades in once the fetch resolves.
  const { data: statsResponse } = useApi<DashboardStats>("/api/dashboard-stats");
  const stats = statsResponse ?? EMPTY_STATS;

  // Recent activity feed (top N entries) from /api/activity.
  const { data: activityResponse } = useApi<ActivityListResponse>(
    "/api/activity?limit=6",
  );
  const recentActivity = activityResponse?.data ?? [];

  const bdLeaderboard = stats.leaderboard;

  return (
    <>
      <Head>
        <title>Dashboard · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Dashboard"
        subtitle="Real-time overview across all profiles and team members"
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Time range"
            >
              <option>Today</option>
              <option>Last 7 days</option>
              <option>Last 30 days</option>
            </Select>
            <Button variant="outline" size="sm">
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* 1. WELCOME HERO STRIP */}
          <Card className="relative overflow-hidden border-transparent brand-gradient text-white">
            <div className="pointer-events-none absolute -top-20 -right-10 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 w-64 h-64 rounded-full bg-brand-300/10 blur-3xl" />
            <div className="relative p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white/90 mb-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-200 pulse-dot" />
                  Live overview
                </div>
                <h2 className="text-2xl lg:text-3xl font-bold tracking-tight">
                  Good morning, {greetingFirstName}
                </h2>
                <p className="mt-2 text-sm lg:text-base text-white/80 leading-relaxed">
                  Your BD team has logged{" "}
                  <span className="font-semibold text-white">{formatNumber(stats.kpis.totalApps)} applications</span>,
                  generated{" "}
                  <span className="font-semibold text-white">{formatNumber(stats.kpis.totalLeads)} leads</span>,
                  and have{" "}
                  <span className="font-semibold text-white">{formatNumber(stats.kpis.upcomingInterviews)} upcoming interviews</span>.
                </p>
              </div>

              <div className="flex items-stretch divide-x divide-white/15 rounded-xl bg-white/5 ring-1 ring-white/10 backdrop-blur px-1">
                <div className="px-5 py-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/60">
                    Applications
                  </div>
                  <div className="text-xl font-bold mt-0.5">{formatNumber(stats.kpis.totalApps)}</div>
                </div>
                <div className="px-5 py-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/60">
                    Leads
                  </div>
                  <div className="text-xl font-bold mt-0.5">{formatNumber(stats.kpis.totalLeads)}</div>
                </div>
                <div className="px-5 py-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/60">
                    Upcoming
                  </div>
                  <div className="text-xl font-bold mt-0.5">{formatNumber(stats.kpis.upcomingInterviews)}</div>
                </div>
              </div>
            </div>
          </Card>

          {/* 2. KPI GRID — real numbers from /api/dashboard-stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Applications"
              value={formatNumber(stats.kpis.totalApps)}
              icon={Briefcase}
              accent="brand"
              sub={`Response rate ${stats.kpis.responseRate}%`}
            />
            <StatCard
              label="Leads"
              value={formatNumber(stats.kpis.totalLeads)}
              icon={Users}
              accent="info"
              sub={stats.kpis.leadValue > 0 ? `$${formatNumber(stats.kpis.leadValue)} pipeline` : "Active pipeline"}
            />
            <StatCard
              label="Interviews"
              value={formatNumber(stats.kpis.interviews)}
              icon={Calendar}
              accent="warn"
              sub={`${stats.kpis.upcomingInterviews} upcoming`}
            />
            <StatCard
              label="Offers"
              value={formatNumber(stats.kpis.offers)}
              icon={Award}
              accent="success"
              sub={stats.kpis.winRate > 0 ? `${stats.kpis.winRate}% win rate` : "Pending review"}
            />
          </div>

          {/* 3. CHARTS ROW */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Wide area chart */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle>Applications &amp; Leads</CardTitle>
                  <CardSub>Last 7 days · daily activity</CardSub>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-ink-600 dark:text-ink-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-brand-700" />
                    Applications
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-ink-600 dark:text-ink-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-brand-300" />
                    Leads
                  </span>
                </div>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={stats.appsPerDay}
                      margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="gApps" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0d7377" stopOpacity={0.4} />
                          <stop offset="100%" stopColor="#0d7377" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5cd9d3" stopOpacity={0.45} />
                          <stop offset="100%" stopColor="#5cd9d3" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        vertical={false}
                        strokeDasharray="3 3"
                        stroke="var(--color-border)"
                      />
                      <XAxis
                        dataKey="day"
                        stroke="var(--color-fg-soft)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="var(--color-fg-soft)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        contentStyle={CHART_TOOLTIP}
                        cursor={{ stroke: "var(--color-border)", strokeWidth: 1 }}
                      />
                      <Area
                        type="monotone"
                        dataKey="apps"
                        stroke="#0d7377"
                        strokeWidth={2}
                        fill="url(#gApps)"
                        name="Applications"
                      />
                      <Area
                        type="monotone"
                        dataKey="leads"
                        stroke="#14a8a3"
                        strokeWidth={2}
                        fill="url(#gLeads)"
                        name="Leads"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>

            {/* Narrow funnel */}
            <Card>
              <CardHeader>
                <CardTitle>Conversion Funnel</CardTitle>
                <CardSub>Pipeline drop-off by stage</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.funnel}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
                    >
                      <CartesianGrid
                        horizontal={false}
                        strokeDasharray="3 3"
                        stroke="var(--color-border)"
                      />
                      <XAxis
                        type="number"
                        stroke="var(--color-fg-soft)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="stage"
                        stroke="var(--color-fg-soft)"
                        fontSize={11}
                        tickLine={false}
                        axisLine={false}
                        width={84}
                      />
                      <Tooltip
                        contentStyle={CHART_TOOLTIP}
                        cursor={{ fill: "var(--color-bg-muted)" }}
                      />
                      <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                        {stats.funnel.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={FUNNEL_COLORS[idx % FUNNEL_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* 4. TWO COLUMN — Portals + Leaderboard */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Portals */}
            <Card className="lg:col-span-2">
              <CardHeader className="flex items-start justify-between">
                <div>
                  <CardTitle>Top performing portals</CardTitle>
                  <CardSub>Applications and response rates</CardSub>
                </div>
                <Button variant="ghost" size="sm">
                  View report
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </CardHeader>
              <CardBody className="p-0">
                <Table>
                  <THead>
                    <TR className="hover:bg-transparent">
                      <TH>Portal</TH>
                      <TH>Applications</TH>
                      <TH className="w-[40%]">Response rate</TH>
                      <TH className="text-right">%</TH>
                    </TR>
                  </THead>
                  <tbody>
                    {stats.portalPerf.map((p) => (
                      <TR key={p.portal}>
                        <TD>
                          <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200 text-[11px] font-bold">
                              {p.portal.slice(0, 2).toUpperCase()}
                            </span>
                            <span className="font-medium text-ink-900 dark:text-ink-100">
                              {p.portal}
                            </span>
                          </div>
                        </TD>
                        <TD className="text-ink-700 dark:text-ink-200 font-medium">
                          {formatNumber(p.apps)}
                        </TD>
                        <TD>
                          <Progress
                            value={p.response * 3}
                            tone={
                              p.response >= 20
                                ? "success"
                                : p.response >= 15
                                ? "brand"
                                : "warn"
                            }
                          />
                        </TD>
                        <TD className="text-right font-semibold text-ink-900 dark:text-ink-100">
                          {p.response}%
                        </TD>
                      </TR>
                    ))}
                  </tbody>
                </Table>
              </CardBody>
            </Card>

            {/* Leaderboard */}
            <Card>
              <CardHeader className="flex items-start justify-between">
                <div>
                  <CardTitle>Team leaderboard</CardTitle>
                  <CardSub>Top BD performers</CardSub>
                </div>
                <Trophy className="w-4 h-4 text-amber-500" />
              </CardHeader>
              <CardBody className="space-y-3">
                {bdLeaderboard.length === 0 && (
                  <div className="text-center text-xs text-ink-500 dark:text-ink-400 py-6">
                    No team activity in the last 7 days.
                  </div>
                )}
                {bdLeaderboard.map((u, idx) => (
                  <div
                    key={u.id}
                    className="flex items-center gap-3 rounded-lg p-2 -mx-2 hover:bg-ink-50 dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <span
                      className={
                        idx === 0
                          ? "inline-flex items-center justify-center w-6 h-6 rounded-md text-[11px] font-bold text-white brand-gradient shadow-sm"
                          : "inline-flex items-center justify-center w-6 h-6 rounded-md text-[11px] font-bold text-ink-600 dark:text-ink-300 bg-ink-100 dark:bg-white/5"
                      }
                    >
                      {idx + 1}
                    </span>
                    <Avatar name={u.name} size={36} ring={idx === 0} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-ink-900 dark:text-ink-100 truncate">
                        {u.name}
                      </div>
                      <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
                        {u.apps} apps · {u.leads} leads
                      </div>
                    </div>
                    <Badge tone="success" className="gap-1">
                      <TrendingUp className="w-3 h-3" />+{u.trend}%
                    </Badge>
                  </div>
                ))}
              </CardBody>
            </Card>
          </div>

          {/* 5. RECENT ACTIVITY */}
          <Card>
            <CardHeader className="flex items-start justify-between">
              <div>
                <CardTitle>Recent activity</CardTitle>
                <CardSub>Latest events across your BD team</CardSub>
              </div>
              <Badge tone="brand" dot>
                Live
              </Badge>
            </CardHeader>
            <CardBody className="p-0">
              <ul className="divide-y divide-ink-100 dark:divide-white/5">
                {recentActivity.length === 0 && (
                  <li className="px-5 py-6 text-center text-xs text-ink-500 dark:text-ink-400">
                    No activity yet.
                  </li>
                )}
                {recentActivity.map((a) => {
                  const Icon = ACTIVITY_ICONS[a.type] ?? Send;
                  return (
                    <li
                      key={a.id}
                      className="flex items-start gap-3 px-5 py-3.5 hover:bg-ink-50/50 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <Avatar name={a.user} size={32} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-ink-900 dark:text-ink-100">
                          <span className="font-semibold">{a.user}</span>{" "}
                          <span className="text-ink-600 dark:text-ink-300">
                            {a.description}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${ACTIVITY_TONES[a.type]}`}
                          >
                            <Icon className="w-3 h-3" />
                            {a.type.replace("_", " ")}
                          </span>
                          {a.meta && <span>· {a.meta}</span>}
                          <span>· {relativeTime(a.at)}</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex justify-center">
                <Button variant="ghost" size="sm">
                  View all activity
                  <ExternalLink className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      </MainLayout>
    </>
  );
}
