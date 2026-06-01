import { useState, useMemo } from "react";
import Head from "next/head";
import { withAuth } from "@/lib/withAuth";

export const getServerSideProps = withAuth({
  roles: ["developer", "admin", "super_admin"],
});
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Send,
  TrendingUp,
  Video,
  Briefcase,
  AlertCircle,
} from "lucide-react";
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addDays,
  isSameDay,
  isToday,
  differenceInMinutes,
} from "date-fns";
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
import { INTERVIEWS, LEADS, TEAM } from "@/lib/mock";
import { cn, relativeTime } from "@/lib/utils";
import type { Interview } from "@/lib/types";
import { useUI } from "@/components/ui-context/UIProvider";

type InterviewType = Interview["type"];

const TYPE_BADGE: Record<
  InterviewType,
  "brand" | "purple" | "warn" | "pink"
> = {
  Screening: "brand",
  Technical: "purple",
  Client: "warn",
  Final: "pink",
};

const TYPE_BAR: Record<InterviewType, string> = {
  Screening: "bg-brand-500",
  Technical: "bg-violet-500",
  Client: "bg-amber-500",
  Final: "bg-pink-500",
};

const DEVELOPERS = ["Omar Sheikh", "Aisha Raza", "Daniyal Khan", "Fatima Yousaf"];

// Mock past interviews with feedback status
function buildPastInterviews(dev: string) {
  return INTERVIEWS.filter(
    (i) => i.developer === dev && new Date(i.start).getTime() < Date.now()
  )
    .sort(
      (a, b) =>
        new Date(b.start).getTime() - new Date(a.start).getTime()
    )
    .slice(0, 6)
    .map((it, idx) => ({
      ...it,
      feedbackStatus: idx % 3 === 1 ? "Pending" : "Submitted",
    }));
}

export default function DeveloperPage() {
  const { openDrawer } = useUI();
  const [selectedDev, setSelectedDev] = useState<string>("Omar Sheikh");
  const [outcome, setOutcome] = useState<"Strong" | "OK" | "Weak">("Strong");

  const firstName = selectedDev.split(" ")[0];
  const devUser = TEAM.find((t) => t.name === selectedDev);

  const allDevInterviews = useMemo(
    () => INTERVIEWS.filter((i) => i.developer === selectedDev),
    [selectedDev]
  );

  const upcomingThisWeek = useMemo(() => {
    const now = new Date();
    const weekEnd = addDays(now, 7);
    return allDevInterviews
      .filter((i) => {
        const d = new Date(i.start);
        return d >= now && d <= weekEnd;
      })
      .sort(
        (a, b) =>
          new Date(a.start).getTime() - new Date(b.start).getTime()
      );
  }, [allDevInterviews]);

  const todayInterviews = useMemo(
    () =>
      allDevInterviews
        .filter((i) => isToday(new Date(i.start)))
        .sort(
          (a, b) =>
            new Date(a.start).getTime() - new Date(b.start).getTime()
        ),
    [allDevInterviews]
  );

  const completedThisWeek = useMemo(() => {
    const ws = startOfWeek(new Date(), { weekStartsOn: 1 });
    const we = endOfWeek(new Date(), { weekStartsOn: 1 });
    return allDevInterviews.filter((i) => {
      const d = new Date(i.start);
      return d >= ws && d <= we && i.status === "Completed";
    }).length;
  }, [allDevInterviews]);

  const pastInterviews = useMemo(
    () => buildPastInterviews(selectedDev),
    [selectedDev]
  );

  const feedbackPending = pastInterviews.filter(
    (p) => p.feedbackStatus === "Pending"
  ).length;

  // Win rate — derived mock based on past interviews
  const winRate = useMemo(() => {
    const total = pastInterviews.length || 1;
    const wins = pastInterviews.filter((p, idx) => idx % 3 !== 1).length;
    return Math.round((wins / total) * 100) || 38;
  }, [pastInterviews]);

  // Next upcoming interview (for hero pill)
  const nextUp = upcomingThisWeek[0];
  const nextUpLabel = useMemo(() => {
    if (!nextUp) return "Nothing soon";
    const minsUntil = differenceInMinutes(new Date(nextUp.start), new Date());
    if (minsUntil <= 0) return `Live: ${nextUp.company} ${nextUp.type}`;
    if (minsUntil < 60)
      return `Next: ${nextUp.company} ${nextUp.type} in ${minsUntil}m`;
    if (minsUntil < 60 * 24)
      return `Next: ${nextUp.company} ${nextUp.type} in ${Math.round(
        minsUntil / 60
      )}h`;
    return `Next: ${nextUp.company} ${nextUp.type} ${format(
      new Date(nextUp.start),
      "EEE h:mm a"
    )}`;
  }, [nextUp]);

  // Mini calendar (current week density)
  const weekDays = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(new Date(), { weekStartsOn: 1 }),
        end: endOfWeek(new Date(), { weekStartsOn: 1 }),
      }),
    []
  );

  const densityFor = (d: Date) =>
    allDevInterviews.filter((i) => isSameDay(new Date(i.start), d)).length;

  // Assigned leads
  const assignedLeads = useMemo(
    () => LEADS.filter((l) => l.assignedDev === selectedDev).slice(0, 4),
    [selectedDev]
  );

  return (
    <>
      <Head>
        <title>Developer Dashboard · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Developer Dashboard"
        subtitle="Your interviews, calendar, and feedback queue"
        actions={
          <div className="flex items-center gap-2">
            <Select
              value={selectedDev}
              onChange={(e) => setSelectedDev(e.target.value)}
              aria-label="Switch developer"
            >
              {DEVELOPERS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            <Button size="sm">
              <Send className="w-3.5 h-3.5" />
              Submit Feedback
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* 1. HERO */}
          <Card className="relative overflow-hidden border-transparent brand-gradient text-white">
            <div className="pointer-events-none absolute -top-16 -right-10 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-10 w-64 h-64 rounded-full bg-brand-300/10 blur-3xl" />
            <div className="relative p-6 lg:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              <div className="flex items-center gap-4 min-w-0">
                <Avatar name={selectedDev} size={56} ring />
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 px-2.5 py-0.5 text-[11px] font-medium text-white/90 mb-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 pulse-dot" />
                    {devUser?.team ?? "Developer"} · Online
                  </div>
                  <h2 className="text-2xl lg:text-3xl font-bold tracking-tight">
                    Hi, {firstName}
                  </h2>
                  <p className="mt-1 text-sm text-white/80">
                    You have{" "}
                    <span className="font-semibold text-white">
                      {upcomingThisWeek.length} upcoming interviews
                    </span>{" "}
                    this week.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 ring-1 ring-white/15 px-3 py-1.5 text-xs font-medium">
                  <Clock className="w-3.5 h-3.5" /> {nextUpLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 ring-1 ring-white/15 px-3 py-1.5 text-xs font-medium">
                  <MessageSquare className="w-3.5 h-3.5" /> Pending feedback:{" "}
                  {feedbackPending}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 ring-1 ring-white/15 px-3 py-1.5 text-xs font-medium">
                  <TrendingUp className="w-3.5 h-3.5" /> Win rate: {winRate}%
                </span>
              </div>
            </div>
          </Card>

          {/* 2. KPI ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Upcoming interviews"
              value={upcomingThisWeek.length}
              icon={CalendarIcon}
              accent="brand"
              sub="Next 7 days"
            />
            <StatCard
              label="Completed this week"
              value={completedThisWeek}
              icon={CheckCircle2}
              accent="success"
              sub="Interviews wrapped"
            />
            <StatCard
              label="Feedback pending"
              value={feedbackPending}
              icon={MessageSquare}
              accent="warn"
              sub="Submit by EOD"
            />
            <StatCard
              label="Win rate"
              value={`${winRate}%`}
              icon={TrendingUp}
              accent="info"
              sub="Last 30 days"
            />
          </div>

          {/* 3. MAIN GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-6">
            {/* LEFT */}
            <div className="space-y-6">
              {/* Today's schedule */}
              <Card>
                <CardHeader className="flex items-start justify-between">
                  <div>
                    <CardTitle>Today&apos;s schedule</CardTitle>
                    <CardSub>
                      {format(new Date(), "EEE, MMM d")} ·{" "}
                      {todayInterviews.length} interview
                      {todayInterviews.length === 1 ? "" : "s"}
                    </CardSub>
                  </div>
                  <CalendarIcon className="w-4 h-4 text-ink-400" />
                </CardHeader>
                <CardBody className="p-0">
                  {todayInterviews.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center px-6 py-12">
                      <div className="rounded-full bg-brand-50 dark:bg-brand-900/30 p-4 mb-3">
                        <CalendarIcon className="w-6 h-6 text-brand-700 dark:text-brand-300" />
                      </div>
                      <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">
                        No interviews today
                      </div>
                      <div className="text-xs text-ink-500 dark:text-ink-400 mt-1">
                        A great day to prep for upcoming rounds.
                      </div>
                    </div>
                  ) : (
                    <ol className="relative px-5 py-4">
                      <span className="absolute left-9 top-4 bottom-4 w-px bg-ink-200 dark:bg-white/10" />
                      {todayInterviews.map((it) => (
                        <li
                          key={it.id}
                          onClick={() => openDrawer("interview", it.id)}
                          className="relative flex gap-4 pb-5 last:pb-0 cursor-pointer rounded-lg hover:bg-ink-50 dark:hover:bg-white/[0.02] transition-colors -mx-2 px-2"
                        >
                          <div className="relative shrink-0">
                            <div
                              className={cn(
                                "relative z-10 w-9 h-9 rounded-full flex items-center justify-center ring-4 ring-white dark:ring-[var(--color-bg-elev)]",
                                TYPE_BAR[it.type],
                                "text-white"
                              )}
                            >
                              <Video className="w-4 h-4" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-ink-900 dark:text-ink-100">
                                {format(new Date(it.start), "h:mm a")}
                              </span>
                              <span className="text-xs text-ink-500 dark:text-ink-400">
                                –{" "}
                                {format(new Date(it.end), "h:mm a")}
                              </span>
                              <Badge tone={TYPE_BADGE[it.type]}>
                                {it.type}
                              </Badge>
                            </div>
                            <div className="mt-1 text-sm font-semibold text-ink-900 dark:text-ink-100">
                              {it.company}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
                              <Avatar name={it.profileName} size={18} />
                              <span>{it.profileName}</span>
                              <span>· Round {it.round}</span>
                            </div>
                            <div className="mt-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-[11px]"
                              >
                                <Video className="w-3 h-3" />
                                Join
                              </Button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </CardBody>
              </Card>

              {/* Upcoming next 7 days */}
              <Card>
                <CardHeader>
                  <CardTitle>Upcoming interviews</CardTitle>
                  <CardSub>Next 7 days</CardSub>
                </CardHeader>
                <CardBody className="p-0">
                  <Table>
                    <THead>
                      <TR className="hover:bg-transparent">
                        <TH>Date / Time</TH>
                        <TH>Company</TH>
                        <TH>Profile</TH>
                        <TH>Type</TH>
                        <TH>Status</TH>
                        <TH className="text-right">Actions</TH>
                      </TR>
                    </THead>
                    <tbody>
                      {upcomingThisWeek.length === 0 && (
                        <TR>
                          <TD
                            colSpan={6}
                            className="text-center py-8 text-ink-500 dark:text-ink-400"
                          >
                            No upcoming interviews in the next 7 days.
                          </TD>
                        </TR>
                      )}
                      {upcomingThisWeek.map((it) => (
                        <TR
                          key={it.id}
                          onClick={() => openDrawer("interview", it.id)}
                          className="cursor-pointer"
                        >
                          <TD>
                            <div className="text-sm font-medium text-ink-900 dark:text-ink-100">
                              {format(new Date(it.start), "EEE, MMM d")}
                            </div>
                            <div className="text-xs text-ink-500 dark:text-ink-400">
                              {format(new Date(it.start), "h:mm a")}
                            </div>
                          </TD>
                          <TD className="font-medium text-ink-900 dark:text-ink-100">
                            {it.company}
                          </TD>
                          <TD>
                            <div className="flex items-center gap-2">
                              <Avatar name={it.profileName} size={22} />
                              <span className="text-xs text-ink-700 dark:text-ink-200 truncate">
                                {it.profileName}
                              </span>
                            </div>
                          </TD>
                          <TD>
                            <Badge tone={TYPE_BADGE[it.type]}>{it.type}</Badge>
                          </TD>
                          <TD>
                            <Badge tone="info" dot>
                              {it.status}
                            </Badge>
                          </TD>
                          <TD
                            className="text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                            >
                              <Video className="w-3 h-3" />
                              Join
                            </Button>
                          </TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                </CardBody>
              </Card>

              {/* Past interviews */}
              <Card>
                <CardHeader>
                  <CardTitle>Past interviews</CardTitle>
                  <CardSub>Last 6 completed rounds</CardSub>
                </CardHeader>
                <CardBody className="p-0">
                  <Table>
                    <THead>
                      <TR className="hover:bg-transparent">
                        <TH>Company</TH>
                        <TH>Type</TH>
                        <TH>Profile</TH>
                        <TH>Date</TH>
                        <TH>Feedback</TH>
                        <TH className="text-right">Action</TH>
                      </TR>
                    </THead>
                    <tbody>
                      {pastInterviews.length === 0 && (
                        <TR>
                          <TD
                            colSpan={6}
                            className="text-center py-8 text-ink-500 dark:text-ink-400"
                          >
                            No past interviews yet.
                          </TD>
                        </TR>
                      )}
                      {pastInterviews.map((it) => (
                        <TR
                          key={it.id}
                          onClick={() => openDrawer("interview", it.id)}
                          className="cursor-pointer"
                        >
                          <TD className="font-medium text-ink-900 dark:text-ink-100">
                            {it.company}
                          </TD>
                          <TD>
                            <Badge tone={TYPE_BADGE[it.type]}>{it.type}</Badge>
                          </TD>
                          <TD>
                            <div className="flex items-center gap-2">
                              <Avatar name={it.profileName} size={22} />
                              <span className="text-xs text-ink-700 dark:text-ink-200 truncate">
                                {it.profileName}
                              </span>
                            </div>
                          </TD>
                          <TD>
                            <div className="text-xs text-ink-700 dark:text-ink-200">
                              {format(new Date(it.start), "MMM d")}
                            </div>
                            <div className="text-[11px] text-ink-500 dark:text-ink-400">
                              {relativeTime(it.start)}
                            </div>
                          </TD>
                          <TD>
                            <Badge
                              tone={
                                it.feedbackStatus === "Submitted"
                                  ? "success"
                                  : "warn"
                              }
                              dot
                            >
                              {it.feedbackStatus}
                            </Badge>
                          </TD>
                          <TD
                            className="text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px]"
                            >
                              <FileText className="w-3 h-3" />
                              View
                            </Button>
                          </TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                </CardBody>
              </Card>
            </div>

            {/* RIGHT */}
            <div className="space-y-6">
              {/* Mini calendar */}
              <Card>
                <CardHeader>
                  <CardTitle>This week</CardTitle>
                  <CardSub>
                    {format(weekDays[0], "MMM d")} –{" "}
                    {format(weekDays[6], "MMM d")}
                  </CardSub>
                </CardHeader>
                <CardBody>
                  <div className="grid grid-cols-7 gap-1.5">
                    {weekDays.map((d) => {
                      const count = densityFor(d);
                      const today = isToday(d);
                      const intensity =
                        count === 0
                          ? "bg-ink-50 dark:bg-white/[0.03]"
                          : count === 1
                          ? "bg-brand-100 dark:bg-brand-900/30"
                          : count === 2
                          ? "bg-brand-300 dark:bg-brand-800/50"
                          : count === 3
                          ? "bg-brand-500/80 text-white dark:bg-brand-700"
                          : "bg-brand-700 text-white dark:bg-brand-600";
                      return (
                        <div
                          key={d.toISOString()}
                          className={cn(
                            "rounded-lg flex flex-col items-center justify-center py-2 transition-all",
                            intensity,
                            today && "ring-2 ring-brand-600"
                          )}
                        >
                          <div
                            className={cn(
                              "text-[10px] uppercase font-semibold",
                              count > 2
                                ? "text-white/80"
                                : "text-ink-500 dark:text-ink-400"
                            )}
                          >
                            {format(d, "EEE")}
                          </div>
                          <div
                            className={cn(
                              "text-base font-bold mt-0.5",
                              count > 2
                                ? "text-white"
                                : "text-ink-900 dark:text-ink-100"
                            )}
                          >
                            {format(d, "d")}
                          </div>
                          <div
                            className={cn(
                              "text-[10px] mt-0.5",
                              count > 2
                                ? "text-white/80"
                                : "text-ink-500 dark:text-ink-400"
                            )}
                          >
                            {count > 0 ? `${count} mtg` : "—"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] text-ink-500 dark:text-ink-400">
                    <span>Less</span>
                    <div className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-ink-50 dark:bg-white/[0.03]" />
                      <span className="w-3 h-3 rounded bg-brand-100 dark:bg-brand-900/30" />
                      <span className="w-3 h-3 rounded bg-brand-300 dark:bg-brand-800/50" />
                      <span className="w-3 h-3 rounded bg-brand-500/80 dark:bg-brand-700" />
                      <span className="w-3 h-3 rounded bg-brand-700 dark:bg-brand-600" />
                    </div>
                    <span>More</span>
                  </div>
                </CardBody>
              </Card>

              {/* Quick feedback form */}
              <Card>
                <CardHeader>
                  <CardTitle>Quick Feedback</CardTitle>
                  <CardSub>Submit a fast post-interview note</CardSub>
                </CardHeader>
                <CardBody className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                      Company / interview
                    </label>
                    <Select className="w-full" aria-label="Interview">
                      {pastInterviews.length === 0 && (
                        <option>No recent interviews</option>
                      )}
                      {pastInterviews.map((it) => (
                        <option key={it.id} value={it.id}>
                          {it.company} — {it.type} ·{" "}
                          {format(new Date(it.start), "MMM d")}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                      Outcome
                    </label>
                    <div className="inline-flex w-full rounded-lg border border-ink-200 dark:border-white/10 bg-white dark:bg-white/5 p-0.5">
                      {(["Strong", "OK", "Weak"] as const).map((o) => {
                        const active = outcome === o;
                        const tone =
                          o === "Strong"
                            ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 ring-emerald-200 dark:bg-emerald-900/30 dark:ring-emerald-700/40"
                            : o === "OK"
                            ? "text-amber-700 dark:text-amber-300 bg-amber-50 ring-amber-200 dark:bg-amber-900/30 dark:ring-amber-700/40"
                            : "text-rose-700 dark:text-rose-300 bg-rose-50 ring-rose-200 dark:bg-rose-900/30 dark:ring-rose-700/40";
                        return (
                          <button
                            key={o}
                            type="button"
                            onClick={() => setOutcome(o)}
                            className={cn(
                              "flex-1 h-8 text-xs font-medium rounded-md transition-all",
                              active
                                ? `ring-1 ${tone}`
                                : "text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-100"
                            )}
                          >
                            {o}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                      Notes
                    </label>
                    <textarea
                      rows={3}
                      placeholder="What went well? Concerns? Next steps?"
                      className={cn(
                        "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
                        "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
                        "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none"
                      )}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                      Next round
                    </label>
                    <Select className="w-full" aria-label="Next round">
                      <option>None — close the loop</option>
                      <option>Technical Interview</option>
                      <option>Client Interview</option>
                      <option>Final Round</option>
                      <option>Offer</option>
                    </Select>
                  </div>

                  <Button size="sm" className="w-full">
                    <Send className="w-3.5 h-3.5" />
                    Submit feedback
                  </Button>
                </CardBody>
              </Card>

              {/* Assigned leads */}
              <Card>
                <CardHeader className="flex items-start justify-between">
                  <div>
                    <CardTitle>Assigned leads</CardTitle>
                    <CardSub>Active pipeline for {firstName}</CardSub>
                  </div>
                  <Briefcase className="w-4 h-4 text-ink-400" />
                </CardHeader>
                <CardBody className="p-0">
                  {assignedLeads.length === 0 ? (
                    <div className="flex flex-col items-center text-center px-6 py-8">
                      <AlertCircle className="w-5 h-5 text-ink-400 mb-2" />
                      <div className="text-sm font-medium text-ink-700 dark:text-ink-200">
                        No leads assigned yet
                      </div>
                      <div className="text-xs text-ink-500 dark:text-ink-400">
                        BD will route fresh leads soon.
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-ink-100 dark:divide-white/5">
                      {assignedLeads.map((l) => (
                        <li
                          key={l.id}
                          className="flex items-center gap-3 px-5 py-3 hover:bg-ink-50/60 dark:hover:bg-white/[0.02] transition-colors"
                        >
                          <Avatar name={l.profileName} size={32} />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-ink-900 dark:text-ink-100 truncate">
                              {l.company}
                            </div>
                            <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
                              via {l.profileName}
                            </div>
                          </div>
                          <Badge
                            tone={
                              l.stage === "Won" || l.stage === "Offer"
                                ? "success"
                                : l.stage === "Lost"
                                ? "danger"
                                : l.stage === "Final Round"
                                ? "pink"
                                : l.stage === "Client Interview"
                                ? "warn"
                                : l.stage === "Technical Interview"
                                ? "purple"
                                : l.stage === "Screening"
                                ? "brand"
                                : "neutral"
                            }
                          >
                            {l.stage}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardBody>
              </Card>
            </div>
          </div>
        </div>
      </MainLayout>
    </>
  );
}
