import { useMemo, useState } from "react";
import Head from "next/head";
import {
  Briefcase,
  Mail,
  Link2 as Linkedin,
  PhoneCall,
  ClipboardList,
  Calendar,
  Users,
  Download,
  Send,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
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
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { TEAM } from "@/lib/mock";
import { cn, relativeTime } from "@/lib/utils";
import type { ActivityLog } from "@/lib/types";
import { useApi } from "@/lib/api";

const CHART_TOOLTIP = {
  background: "var(--color-bg-elev)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--color-fg)",
} as const;

const ACTIVITY_ICONS: Record<ActivityLog["type"], React.ComponentType<{ className?: string }>> = {
  application: Briefcase,
  lead: Users,
  interview: Calendar,
  email: Mail,
  linkedin: Linkedin,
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

function build14Days() {
  const out: { day: string; apps: number; emails: number; linkedin: number }[] = [];
  let seed = 31;
  for (let i = 13; i >= 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const r = seed / 233280;
    const d = new Date(Date.now() - i * 86400000);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    out.push({
      day: label,
      apps: Math.round(20 + r * 40),
      emails: Math.round(15 + r * 30),
      linkedin: Math.round(8 + r * 22),
    });
  }
  return out;
}

function groupActivity(items: ActivityLog[]) {
  const now = Date.now();
  const oneDay = 86400000;
  const groups: Record<string, ActivityLog[]> = { Today: [], Yesterday: [], "This Week": [], Earlier: [] };
  items.forEach((a) => {
    const diff = now - new Date(a.at).getTime();
    if (diff < oneDay) groups.Today.push(a);
    else if (diff < 2 * oneDay) groups.Yesterday.push(a);
    else if (diff < 7 * oneDay) groups["This Week"].push(a);
    else groups.Earlier.push(a);
  });
  return groups;
}

interface ActivityListResponse {
  data: ActivityLog[];
  count?: number;
}

export default function ActivityPage() {
  const [userFilter, setUserFilter] = useState("All users");
  const [typeFilter, setTypeFilter] = useState("All types");

  const { data, loading, error } = useApi<ActivityListResponse>("/api/activity?limit=200");
  const items = useMemo<ActivityLog[]>(() => data?.data ?? [], [data]);

  const chartData = useMemo(() => build14Days(), []);
  const grouped = useMemo(() => groupActivity(items), [items]);

  const bdMembers = TEAM.filter((t) => t.role === "bd" || t.role === "admin");

  const weeklyTable = useMemo(() => {
    return bdMembers.map((u, idx) => {
      const seed = (u.name.charCodeAt(0) * 13 + idx * 17) % 100;
      return {
        ...u,
        apps: 30 + (seed % 25),
        emails: 22 + (seed % 18),
        linkedin: 18 + (seed % 15),
        calls: 5 + (seed % 8),
        followUps: 8 + (seed % 12),
        total: 0,
      };
    }).map((r) => ({ ...r, total: r.apps + r.emails + r.linkedin + r.calls + r.followUps }))
      .sort((a, b) => b.total - a.total);
  }, [bdMembers]);

  return (
    <>
      <Head>
        <title>Activity · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Activity Log"
        subtitle="Every applied, emailed, called, followed up — across the team"
        actions={
          <div className="flex items-center gap-2">
            <Select value={userFilter} onChange={(e) => setUserFilter(e.target.value)}>
              <option>All users</option>
              {bdMembers.map((u) => (
                <option key={u.id}>{u.name}</option>
              ))}
            </Select>
            <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option>All types</option>
              <option>application</option>
              <option>email</option>
              <option>linkedin</option>
              <option>call</option>
              <option>follow_up</option>
              <option>interview</option>
              <option>lead</option>
            </Select>
            <Button variant="outline" size="sm">
              <Download className="w-3.5 h-3.5" />
              Export
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Daily summary strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatCard label="Apps today" value={48} icon={Briefcase} accent="brand" delta={11} />
            <StatCard label="Emails sent" value={132} icon={Mail} accent="purple" delta={7} />
            <StatCard label="LinkedIn msgs" value={86} icon={Linkedin} accent="info" delta={-3} />
            <StatCard label="Calls" value={14} icon={PhoneCall} accent="success" delta={9} />
            <StatCard label="Follow-ups" value={27} icon={ClipboardList} accent="warn" delta={5} />
          </div>

          {/* Daily activity chart */}
          <Card>
            <CardHeader>
              <CardTitle>Daily activity</CardTitle>
              <CardSub>Apps, emails, and LinkedIn messages — last 14 days</CardSub>
            </CardHeader>
            <CardBody>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" stroke="var(--color-fg-soft)" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--color-bg-muted)" }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
                    <Bar dataKey="apps" stackId="a" fill="#0d7377" name="Applications" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="emails" stackId="a" fill="#8b5cf6" name="Emails" />
                    <Bar dataKey="linkedin" stackId="a" fill="#14a8a3" name="LinkedIn" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardBody>
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader>
              <CardTitle>Activity timeline</CardTitle>
              <CardSub>Chronological log grouped by day</CardSub>
            </CardHeader>
            <CardBody>
              {error ? (
                <div className="py-6 text-sm text-rose-600 dark:text-rose-300">
                  Failed to load activity: {error}
                </div>
              ) : loading && items.length === 0 ? (
                <div className="py-6 text-sm text-ink-500 dark:text-ink-400">
                  Loading activity…
                </div>
              ) : null}
              <div className="space-y-7">
                {Object.entries(grouped).map(([group, items]) =>
                  items.length === 0 ? null : (
                    <div key={group}>
                      <div className="flex items-center gap-3 mb-3">
                        <div className="text-xs font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">{group}</div>
                        <div className="flex-1 h-px bg-ink-100 dark:bg-white/5" />
                        <Badge tone="neutral">{items.length}</Badge>
                      </div>
                      <div className="relative pl-8">
                        <div className="absolute left-3 top-1 bottom-1 w-px bg-ink-200 dark:bg-white/10" />
                        <ul className="space-y-4">
                          {items.map((a) => {
                            const Icon = ACTIVITY_ICONS[a.type] ?? Send;
                            return (
                              <li key={a.id} className="relative">
                                <span className={cn("absolute -left-[22px] top-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-[var(--color-bg)]", ACTIVITY_TONES[a.type])}>
                                  <Icon className="w-3 h-3" />
                                </span>
                                <div className="flex items-start gap-3">
                                  <Avatar name={a.user} size={28} />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm text-ink-900 dark:text-ink-100">
                                      <span className="font-semibold">{a.user}</span>{" "}
                                      <span className="text-ink-600 dark:text-ink-300">{a.description}</span>
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
                                      <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5", ACTIVITY_TONES[a.type])}>
                                        {a.type.replace("_", " ")}
                                      </span>
                                      {a.meta && <span>· {a.meta}</span>}
                                    </div>
                                  </div>
                                  <span className="text-xs text-ink-500 dark:text-ink-400 whitespace-nowrap">{relativeTime(a.at)}</span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </div>
                  )
                )}
              </div>
            </CardBody>
          </Card>

          {/* Weekly summary */}
          <Card>
            <CardHeader>
              <CardTitle>Weekly summary</CardTitle>
              <CardSub>Activity counts per BD team member · this week</CardSub>
            </CardHeader>
            <CardBody className="p-0">
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Member</TH>
                    <TH>Apps</TH>
                    <TH>Emails</TH>
                    <TH>LinkedIn</TH>
                    <TH>Calls</TH>
                    <TH>Follow-ups</TH>
                    <TH className="text-right">Total</TH>
                  </TR>
                </THead>
                <tbody>
                  {weeklyTable.map((r) => (
                    <TR key={r.id}>
                      <TD>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={r.name} size={30} />
                          <div>
                            <div className="font-medium text-ink-900 dark:text-ink-100">{r.name}</div>
                            <div className="text-xs text-ink-500 dark:text-ink-400">{r.team}</div>
                          </div>
                        </div>
                      </TD>
                      <TD>{r.apps}</TD>
                      <TD>{r.emails}</TD>
                      <TD>{r.linkedin}</TD>
                      <TD>{r.calls}</TD>
                      <TD>{r.followUps}</TD>
                      <TD className="text-right">
                        <Badge tone="brand">{r.total}</Badge>
                      </TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </div>
      </MainLayout>
    </>
  );
}
