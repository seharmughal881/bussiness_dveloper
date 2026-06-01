import { useMemo, useState } from "react";
import Head from "next/head";
import {
  Target,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  AlertOctagon,
  Plus,
  CalendarDays,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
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
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Progress } from "@/components/ui/Progress";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { TEAM, ACTIVITY } from "@/lib/mock";
import { cn, relativeTime } from "@/lib/utils";
import type { Goal } from "@/lib/types";
import { useApi } from "@/lib/api";
import { useUI } from "@/components/ui-context/UIProvider";

type View = "Active" | "Completed" | "All";

const STATUS_TONES: Record<Goal["status"], "success" | "warn" | "danger" | "brand"> = {
  "On Track": "success",
  "At Risk": "warn",
  Behind: "danger",
  Completed: "brand",
};

const PERIOD_TONES: Record<Goal["period"], "info" | "purple" | "pink"> = {
  Daily: "info",
  Weekly: "purple",
  Monthly: "pink",
};

interface GoalListResponse {
  data: Goal[];
  summary: { total: number; onTrack: number; atRisk: number; behind: number; completed: number };
}

export default function GoalsPage() {
  const { openCreate, goalsVersion, bumpGoals, pushToast } = useUI();

  const handleDeleteGoal = async (goal: Goal) => {
    if (!window.confirm(`Delete goal "${goal.title}"?`)) return;
    try {
      await api.goals.delete(goal.id);
      pushToast({ title: "Goal deleted", tone: "info" });
      bumpGoals();
    } catch (err) {
      pushToast({
        title: "Delete failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    }
  };
  const [view, setView] = useState<View>("Active");

  const { data, loading, error } = useApi<GoalListResponse>("/api/goals", [goalsVersion]);
  const goals = useMemo<Goal[]>(() => data?.data ?? [], [data]);

  const filtered = useMemo(() => {
    if (view === "All") return goals;
    if (view === "Completed") return goals.filter((g) => g.status === "Completed");
    return goals.filter((g) => g.status !== "Completed");
  }, [goals, view]);

  const counts = useMemo(() => {
    return {
      active: goals.filter((g) => g.status !== "Completed").length,
      onTrack: goals.filter((g) => g.status === "On Track").length,
      atRisk: goals.filter((g) => g.status === "At Risk").length,
      behind: goals.filter((g) => g.status === "Behind").length,
    };
  }, [goals]);

  const teamScored = useMemo(() => {
    const members = TEAM.filter((t) => t.role === "bd" || t.role === "admin");
    return members.map((u, idx) => {
      const seed = (u.name.charCodeAt(0) * 7 + idx * 11) % 100;
      const outreach = 50 + (seed % 45);
      const conv = 40 + ((seed * 3) % 55);
      const speed = 45 + ((seed * 5) % 50);
      const score = Math.round((outreach + conv + speed) / 3);
      const weekly = (seed % 17) - 6;
      return { ...u, outreach, conv, speed, score, weekly };
    }).sort((a, b) => b.score - a.score);
  }, []);

  const recentUpdates = ACTIVITY.slice(0, 6);

  return (
    <>
      <Head>
        <title>Goals &amp; KPIs · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Goals & KPIs"
        subtitle="Targets, progress, and team performance against quotas"
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-ink-200 dark:border-white/10 p-0.5 bg-white dark:bg-white/5">
              {(["Active", "Completed", "All"] as View[]).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={cn(
                    "h-7 px-3 text-xs font-medium rounded-md transition-colors",
                    view === v
                      ? "bg-brand-700 text-white"
                      : "text-ink-600 dark:text-ink-300 hover:bg-ink-50 dark:hover:bg-white/5"
                  )}
                >
                  {v}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => openCreate("goal")}>
              <Plus className="w-3.5 h-3.5" />
              Create Goal
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {error && (
            <Card>
              <CardBody className="py-4 text-sm text-rose-600 dark:text-rose-300">
                Failed to load goals: {error}
              </CardBody>
            </Card>
          )}
          {loading && goals.length === 0 && (
            <Card>
              <CardBody className="py-4 text-sm text-ink-500 dark:text-ink-400">
                Loading goals…
              </CardBody>
            </Card>
          )}

          {/* Summary stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Active goals" value={counts.active} icon={Target} accent="brand" sub="In progress" />
            <StatCard label="On track" value={counts.onTrack} icon={TrendingUp} accent="success" sub="Performing well" />
            <StatCard label="At risk" value={counts.atRisk} icon={AlertTriangle} accent="warn" sub="Need attention" />
            <StatCard label="Behind" value={counts.behind} icon={AlertOctagon} accent="purple" sub="Off pace" />
          </div>

          {/* Goal cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filtered.map((g) => {
              const pct = Math.min(100, Math.round((g.current / g.target) * 100));
              const progressTone =
                g.status === "Completed"
                  ? "success"
                  : g.status === "Behind"
                  ? "danger"
                  : g.status === "At Risk"
                  ? "warn"
                  : "brand";
              const positive = pct >= 70;
              return (
                <Card key={g.id} className="p-5 flex flex-col gap-4 hover:shadow-[var(--shadow-pop)] transition-shadow">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-ink-900 dark:text-ink-100">
                        {g.title}
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Badge tone={PERIOD_TONES[g.period]}>{g.period}</Badge>
                        <div className="flex items-center gap-1.5">
                          <Avatar name={g.owner} size={20} />
                          <span className="text-xs text-ink-500 dark:text-ink-400 truncate">{g.owner}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge tone={STATUS_TONES[g.status]}>{g.status}</Badge>
                      <button
                        type="button"
                        onClick={() => handleDeleteGoal(g)}
                        aria-label="Delete goal"
                        className="p-1 rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-300 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-bold tracking-tight text-ink-900 dark:text-ink-100">{g.current}</span>
                      <span className="text-lg text-ink-400">/</span>
                      <span className="text-lg font-semibold text-ink-500 dark:text-ink-400">{g.target}</span>
                      <span className="ml-1 text-xs text-ink-500 dark:text-ink-400">{g.unit}</span>
                    </div>
                    <div className="mt-3">
                      <Progress value={pct} tone={progressTone} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <span className={cn("inline-flex items-center gap-1 font-semibold", positive ? "text-emerald-600" : "text-rose-600")}>
                        {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                        {pct}% complete
                      </span>
                      <span className="text-ink-500 dark:text-ink-400">{g.target - g.current} to go</span>
                    </div>
                  </div>

                  <div className="mt-auto pt-2 border-t border-ink-100 dark:border-white/5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs text-ink-500 dark:text-ink-400">
                      <CalendarDays className="w-3.5 h-3.5" />
                      Due {relativeTime(g.dueDate)}
                    </span>
                    <Button variant="outline" size="sm">
                      View details
                      <ExternalLink className="w-3 h-3" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Team performance scoring */}
          <Card>
            <CardHeader>
              <CardTitle>Team performance scoring</CardTitle>
              <CardSub>Outreach, conversion, and speed across the BD team</CardSub>
            </CardHeader>
            <CardBody className="p-0">
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Member</TH>
                    <TH>Score</TH>
                    <TH>Outreach</TH>
                    <TH>Conversion</TH>
                    <TH>Speed</TH>
                    <TH className="text-right">Weekly trend</TH>
                  </TR>
                </THead>
                <tbody>
                  {teamScored.map((m) => {
                    const positive = m.weekly >= 0;
                    return (
                      <TR key={m.id}>
                        <TD>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={m.name} size={32} />
                            <div>
                              <div className="font-medium text-ink-900 dark:text-ink-100">{m.name}</div>
                              <div className="text-xs text-ink-500 dark:text-ink-400">{m.team}</div>
                            </div>
                          </div>
                        </TD>
                        <TD>
                          <div className="inline-flex items-center justify-center min-w-[3rem] h-7 rounded-md brand-gradient text-white font-bold text-xs">
                            {m.score}
                          </div>
                        </TD>
                        <TD className="w-44">
                          <div className="flex items-center gap-2">
                            <Progress value={m.outreach} tone="brand" className="w-24" />
                            <span className="text-xs text-ink-500 dark:text-ink-400 w-8 text-right">{m.outreach}</span>
                          </div>
                        </TD>
                        <TD className="w-44">
                          <div className="flex items-center gap-2">
                            <Progress value={m.conv} tone="success" className="w-24" />
                            <span className="text-xs text-ink-500 dark:text-ink-400 w-8 text-right">{m.conv}</span>
                          </div>
                        </TD>
                        <TD className="w-44">
                          <div className="flex items-center gap-2">
                            <Progress value={m.speed} tone="warn" className="w-24" />
                            <span className="text-xs text-ink-500 dark:text-ink-400 w-8 text-right">{m.speed}</span>
                          </div>
                        </TD>
                        <TD className="text-right">
                          <span className={cn("inline-flex items-center gap-1 text-xs font-semibold", positive ? "text-emerald-600" : "text-rose-600")}>
                            {positive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                            {positive ? "+" : ""}{m.weekly}%
                          </span>
                        </TD>
                      </TR>
                    );
                  })}
                </tbody>
              </Table>
            </CardBody>
          </Card>

          {/* Two column: updates + alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Recent goal updates</CardTitle>
                <CardSub>Latest movement against active targets</CardSub>
              </CardHeader>
              <CardBody className="p-0">
                <ul className="divide-y divide-ink-100 dark:divide-white/5">
                  {recentUpdates.map((a) => (
                    <li key={a.id} className="flex items-start gap-3 px-5 py-3">
                      <Avatar name={a.user} size={30} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-ink-900 dark:text-ink-100">
                          <span className="font-semibold">{a.user}</span>{" "}
                          <span className="text-ink-600 dark:text-ink-300">{a.description}</span>
                        </div>
                        <div className="text-xs text-ink-500 dark:text-ink-400 mt-0.5">
                          {a.meta && <>· {a.meta} </>}
                          {relativeTime(a.at)}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Alerts</CardTitle>
                <CardSub>Missed and at-risk targets</CardSub>
              </CardHeader>
              <CardBody className="space-y-3">
                <div className="flex items-start gap-3 rounded-lg p-3 border-l-4 border-rose-500 bg-rose-50/60 dark:bg-rose-900/15">
                  <AlertOctagon className="w-5 h-5 text-rose-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">Monthly offers target behind</div>
                    <p className="text-xs text-ink-600 dark:text-ink-300 mt-0.5">
                      Only 2/4 offers secured with 14 days remaining. Consider escalating pipeline.
                    </p>
                  </div>
                  <Button variant="outline" size="sm">Review</Button>
                </div>
                <div className="flex items-start gap-3 rounded-lg p-3 border-l-4 border-amber-500 bg-amber-50/60 dark:bg-amber-900/15">
                  <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">Weekly interviews at risk</div>
                    <p className="text-xs text-ink-600 dark:text-ink-300 mt-0.5">
                      7/12 interviews scheduled. 3 days left to hit the target.
                    </p>
                  </div>
                  <Button variant="outline" size="sm">View</Button>
                </div>
                <div className="flex items-start gap-3 rounded-lg p-3 border-l-4 border-amber-500 bg-amber-50/60 dark:bg-amber-900/15">
                  <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">LinkedIn outreach pace slowing</div>
                    <p className="text-xs text-ink-600 dark:text-ink-300 mt-0.5">
                      Only 102 of 150 messages sent. Add follow-up sequence.
                    </p>
                  </div>
                  <Button variant="outline" size="sm">View</Button>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      </MainLayout>
    </>
  );
}
