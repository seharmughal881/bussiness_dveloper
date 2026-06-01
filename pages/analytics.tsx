import { useState, useMemo } from "react";
import Head from "next/head";
import {
  Briefcase,
  TrendingUp,
  TrendingDown,
  Target,
  Clock,
  Trophy,
  Medal,
  Award,
  Download,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
  Legend,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";
import { MainLayout } from "@/components/layout/MainLayout";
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
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import {
  FUNNEL,
  PORTAL_PERF,
  PROFILES,
  TEAM,
  ACTIVITY,
} from "@/lib/mock";
import { cn, formatNumber } from "@/lib/utils";

const CHART_TOOLTIP = {
  background: "var(--color-bg-elev)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--color-fg)",
} as const;

const FUNNEL_COLORS = ["#0d7377", "#14a8a3", "#2cc0bb", "#5cd9d3", "#94ebe7", "#c9f5f3"];
const PIE_COLORS = ["#0d7377", "#14a8a3", "#5cd9d3", "#8b5cf6", "#f59e0b", "#10b981", "#ec4899"];

function buildTrend() {
  const out: { day: string; apps: number; leads: number }[] = [];
  const labels = ["W1", "W2", "W3", "W4"];
  let seed = 17;
  for (let i = 0; i < 28; i++) {
    seed = (seed * 9301 + 49297) % 233280;
    const r = seed / 233280;
    const week = Math.floor(i / 7);
    const day = i % 7;
    const apps = Math.round(38 + r * 35 + week * 3);
    const leads = Math.round(apps * (0.12 + r * 0.1));
    out.push({ day: `${labels[week]}·D${day + 1}`, apps, leads });
  }
  return out;
}

export default function AnalyticsPage() {
  const [range, setRange] = useState("Last 30 days");

  const trend = useMemo(() => buildTrend(), []);
  const totalApps = useMemo(() => trend.reduce((s, t) => s + t.apps, 0), [trend]);

  const topProfiles = [...PROFILES]
    .sort((a, b) => b.totalLeads - a.totalLeads)
    .slice(0, 5)
    .map((p) => ({ name: p.name.split(" ")[0], leads: p.totalLeads }));

  const portalRows = [...PORTAL_PERF].sort((a, b) => b.apps - a.apps);

  const activityMix = useMemo(() => {
    const counts: Record<string, number> = {};
    ACTIVITY.forEach((a) => {
      counts[a.type] = (counts[a.type] ?? 0) + 1;
    });
    // pad with mock totals so the pie has weight
    const padded: Record<string, number> = {
      application: 412,
      email: 286,
      linkedin: 198,
      call: 84,
      follow_up: 132,
      lead: 76,
      interview: 47,
    };
    return Object.keys(padded).map((k) => ({
      name: k.replace("_", " "),
      value: padded[k] + (counts[k] ?? 0),
    }));
  }, []);

  const bdMembers = TEAM.filter((t) => t.role === "bd" || t.role === "admin");
  const leaderboard = bdMembers
    .map((u, idx) => {
      const seed = (u.name.charCodeAt(0) * 13 + idx * 7) % 100;
      const apps = 80 + seed + idx * 4;
      const leads = Math.round(apps * 0.18) - idx;
      const interviews = Math.max(2, Math.round(leads * 0.45) - idx);
      const conv = Math.round((interviews / apps) * 100 * 10) / 10;
      const trendPct = (seed % 25) - 8;
      return { ...u, apps, leads, interviews, conv, trend: trendPct };
    })
    .sort((a, b) => b.apps - a.apps);

  const topPerformer = leaderboard[0];

  const radarData = useMemo(() => {
    const top3 = [...PROFILES].sort((a, b) => b.totalLeads - a.totalLeads).slice(0, 3);
    const metrics = [
      { key: "Apps", get: (p: typeof PROFILES[number]) => Math.round((p.totalApplications / 412) * 100) },
      { key: "Response", get: (p: typeof PROFILES[number]) => p.responseRate * 4 },
      { key: "Leads", get: (p: typeof PROFILES[number]) => Math.round((p.totalLeads / 87) * 100) },
      { key: "Conversion", get: (p: typeof PROFILES[number]) => p.conversionRate * 4 },
      { key: "Rate", get: (p: typeof PROFILES[number]) => Math.round((p.hourlyRate / 110) * 100) },
    ];
    return metrics.map((m) => {
      const row: Record<string, string | number> = { metric: m.key };
      top3.forEach((p) => (row[p.name.split(" ")[0]] = m.get(p)));
      return row;
    });
  }, []);

  const radarSubjects = useMemo(
    () => [...PROFILES].sort((a, b) => b.totalLeads - a.totalLeads).slice(0, 3),
    []
  );

  return (
    <>
      <Head>
        <title>Analytics · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Analytics"
        subtitle="Deep performance metrics across team, profiles, and channels"
        actions={
          <div className="flex items-center gap-2">
            <Select value={range} onChange={(e) => setRange(e.target.value)}>
              <option>Last 7 days</option>
              <option>Last 30 days</option>
              <option>Last 90 days</option>
              <option>This year</option>
            </Select>
            <Button variant="outline" size="sm">
              <Download className="w-3.5 h-3.5" />
              Export PDF
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* KPI grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <StatCard
              label="Total apps"
              value={formatNumber(totalApps)}
              delta={14}
              icon={Briefcase}
              accent="brand"
              sub={range}
            />
            <StatCard
              label="Avg response %"
              value="19.4%"
              delta={3}
              icon={TrendingUp}
              accent="info"
              sub="Across all portals"
            />
            <StatCard
              label="Conversion %"
              value="6.8%"
              delta={-1}
              icon={Target}
              accent="success"
              sub="Apps → interview"
            />
            <StatCard
              label="Cycle time"
              value="11.2 days"
              delta={-4}
              icon={Clock}
              accent="warn"
              sub="Apply → offer (avg)"
            />
            <Card className="p-5">
              <div className="text-xs font-medium text-ink-500 dark:text-ink-400 uppercase tracking-wide">
                Top performer
              </div>
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={topPerformer.name} size={40} ring />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-ink-900 dark:text-ink-100 truncate">
                    {topPerformer.name}
                  </div>
                  <Badge tone="brand" className="mt-1">
                    <Trophy className="w-3 h-3" /> {topPerformer.apps} apps
                  </Badge>
                </div>
              </div>
            </Card>
          </div>

          {/* Charts grid 1 */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Applications &amp; Leads trend</CardTitle>
                <CardSub>Last 4 weeks · daily counts</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="aApps" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#0d7377" stopOpacity={0.5} />
                          <stop offset="100%" stopColor="#0d7377" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="aLeads" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#5cd9d3" stopOpacity={0.5} />
                          <stop offset="100%" stopColor="#5cd9d3" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="day" stroke="var(--color-fg-soft)" fontSize={10} tickLine={false} axisLine={false} interval={3} />
                      <YAxis stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={CHART_TOOLTIP} />
                      <Area type="monotone" dataKey="apps" stackId="1" stroke="#0d7377" strokeWidth={2} fill="url(#aApps)" name="Applications" />
                      <Area type="monotone" dataKey="leads" stackId="1" stroke="#14a8a3" strokeWidth={2} fill="url(#aLeads)" name="Leads" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Conversion funnel</CardTitle>
                <CardSub>Drop-off across pipeline stages</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={FUNNEL} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="stage" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} width={96} />
                      <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--color-bg-muted)" }} />
                      <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                        {FUNNEL.map((_, i) => (
                          <Cell key={i} fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* Charts grid 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Best-performing profiles</CardTitle>
                <CardSub>By total leads generated</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topProfiles} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="name" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} width={70} />
                      <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--color-bg-muted)" }} />
                      <Bar dataKey="leads" radius={[0, 6, 6, 0]} fill="#0d7377" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Best-performing portals</CardTitle>
                <CardSub>Applications submitted</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={portalRows} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis type="category" dataKey="portal" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} width={100} />
                      <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--color-bg-muted)" }} />
                      <Bar dataKey="apps" radius={[0, 6, 6, 0]} fill="#14a8a3" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Team activity mix</CardTitle>
                <CardSub>Distribution by type</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={activityMix} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2}>
                        {activityMix.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP} />
                      <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>
          </div>

          {/* Team leaderboard */}
          <Card>
            <CardHeader className="flex items-start justify-between">
              <div>
                <CardTitle>Team leaderboard</CardTitle>
                <CardSub>BD performance ranking</CardSub>
              </div>
              <Badge tone="brand" dot>This period</Badge>
            </CardHeader>
            <CardBody className="p-0">
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH className="w-12">#</TH>
                    <TH>Member</TH>
                    <TH>Team</TH>
                    <TH>Apps</TH>
                    <TH>Leads</TH>
                    <TH>Interviews</TH>
                    <TH>Conv %</TH>
                    <TH className="text-right">Trend</TH>
                  </TR>
                </THead>
                <tbody>
                  {leaderboard.map((u, idx) => {
                    const MedalIcon = idx === 0 ? Trophy : idx === 1 ? Medal : idx === 2 ? Award : null;
                    const medalTone = idx === 0 ? "text-amber-500" : idx === 1 ? "text-ink-400" : "text-amber-700";
                    const positive = u.trend >= 0;
                    return (
                      <TR key={u.id}>
                        <TD>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-ink-700 dark:text-ink-200">{idx + 1}</span>
                            {MedalIcon && <MedalIcon className={cn("w-4 h-4", medalTone)} />}
                          </div>
                        </TD>
                        <TD>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={u.name} size={32} />
                            <span className="font-medium text-ink-900 dark:text-ink-100">{u.name}</span>
                          </div>
                        </TD>
                        <TD className="text-ink-600 dark:text-ink-300">{u.team}</TD>
                        <TD className="font-semibold text-ink-900 dark:text-ink-100">{u.apps}</TD>
                        <TD>{u.leads}</TD>
                        <TD>{u.interviews}</TD>
                        <TD>{u.conv}%</TD>
                        <TD className="text-right">
                          <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", positive ? "text-emerald-600" : "text-rose-600")}>
                            {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                            {positive ? "+" : ""}{u.trend}%
                          </span>
                        </TD>
                      </TR>
                    );
                  })}
                </tbody>
              </Table>
            </CardBody>
          </Card>

          {/* Radar */}
          <Card>
            <CardHeader>
              <CardTitle>Profile performance comparison</CardTitle>
              <CardSub>Top 3 profiles across key metrics</CardSub>
            </CardHeader>
            <CardBody>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="var(--color-border)" />
                    <PolarAngleAxis dataKey="metric" stroke="var(--color-fg-soft)" fontSize={11} />
                    <PolarRadiusAxis stroke="var(--color-fg-soft)" fontSize={10} />
                    {radarSubjects.map((p, i) => (
                      <Radar
                        key={p.id}
                        name={p.name}
                        dataKey={p.name.split(" ")[0]}
                        stroke={["#0d7377", "#8b5cf6", "#f59e0b"][i]}
                        fill={["#0d7377", "#8b5cf6", "#f59e0b"][i]}
                        fillOpacity={0.18}
                        strokeWidth={2}
                      />
                    ))}
                    <Tooltip contentStyle={CHART_TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>
        </div>
      </MainLayout>
    </>
  );
}
