import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Video,
  CalendarDays,
  Clock,
  MessageSquare,
  CheckCircle2,
  Globe,
  RefreshCw,
  Loader2,
  Bell,
  BellOff,
} from "lucide-react";
import {
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addDays,
  addWeeks,
  startOfMonth,
  endOfMonth,
  addMonths,
} from "date-fns";
import { MainLayout } from "@/components/layout/MainLayout";
import {
  Card,
  CardHeader,
  CardBody,
  CardTitle,
  CardSub,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { EventEditorDrawer } from "@/components/drawers/EventEditorDrawer";
import { useUI } from "@/components/ui-context/UIProvider";
import { TEAM } from "@/lib/mock";
import { api } from "@/lib/api";
import { cn, relativeTime } from "@/lib/utils";
import {
  COMMON_TIMEZONES,
  browserTimezone,
  dayKeyInTZ,
  formatInTZ,
  getViewerTimezone,
  isTodayInTZ,
  minutesFromMidnightInTZ,
  setViewerTimezone,
  tzAbbrev,
} from "@/lib/tz";
import type { Interview, InterviewType } from "@/lib/types";

type ViewMode = "day" | "week" | "month";

const TYPES: InterviewType[] = ["Screening", "Technical", "Client", "Final"];

const TYPE_STYLES: Record<
  InterviewType,
  {
    block: string;
    chip: string;
    bar: string;
    dot: string;
    badge: "brand" | "purple" | "warn" | "pink";
  }
> = {
  Screening: {
    block:
      "bg-brand-100 text-brand-800 border-brand-300 dark:bg-brand-900/40 dark:text-brand-200 dark:border-brand-700/60",
    chip: "bg-brand-100 text-brand-800 ring-brand-200 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-700/40",
    bar: "bg-brand-500",
    dot: "bg-brand-500",
    badge: "brand",
  },
  Technical: {
    block:
      "bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-900/40 dark:text-violet-200 dark:border-violet-700/60",
    chip: "bg-violet-100 text-violet-800 ring-violet-200 dark:bg-violet-900/40 dark:text-violet-200 dark:ring-violet-700/40",
    bar: "bg-violet-500",
    dot: "bg-violet-500",
    badge: "purple",
  },
  Client: {
    block:
      "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700/60",
    chip: "bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700/40",
    bar: "bg-amber-500",
    dot: "bg-amber-500",
    badge: "warn",
  },
  Final: {
    block:
      "bg-pink-100 text-pink-800 border-pink-300 dark:bg-pink-900/40 dark:text-pink-200 dark:border-pink-700/60",
    chip: "bg-pink-100 text-pink-800 ring-pink-200 dark:bg-pink-900/40 dark:text-pink-200 dark:ring-pink-700/40",
    bar: "bg-pink-500",
    dot: "bg-pink-500",
    badge: "pink",
  },
};

const DAY_START_HOUR = 8;
const DAY_END_HOUR = 20;
const HOURS = DAY_END_HOUR - DAY_START_HOUR;
const PX_PER_MIN = 1;
const HOUR_HEIGHT = 60;
const GRID_HEIGHT = HOURS * HOUR_HEIGHT;

function offsetMinutesInTZ(iso: string, tz: string): number {
  return minutesFromMidnightInTZ(iso, tz) - DAY_START_HOUR * 60;
}

function clampPositiveMinutes(min: number) {
  return Math.max(0, Math.min(HOURS * 60, min));
}

const DEV_STATUS: Record<string, "Available" | "Busy" | "Off"> = {
  "Omar Sheikh": "Available",
  "Aisha Raza": "Busy",
  "Daniyal Khan": "Available",
  "Fatima Yousaf": "Off",
};

const STATUS_DOT: Record<"Available" | "Busy" | "Off", string> = {
  Available: "bg-emerald-500",
  Busy: "bg-amber-500",
  Off: "bg-ink-400 dark:bg-ink-500",
};

export default function CalendarPage() {
  const { pushToast, interviewsVersion } = useUI();
  const [view, setView] = useState<ViewMode>("week");
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [typeFilters, setTypeFilters] = useState<Set<InterviewType>>(
    new Set(TYPES),
  );

  const [viewerTZ, setViewerTZ] = useState<string>("UTC");
  useEffect(() => {
    setViewerTZ(getViewerTimezone());
  }, []);
  function changeViewerTZ(tz: string) {
    setViewerTimezone(tz);
    setViewerTZ(tz);
  }

  const [events, setEvents] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncEnabled, setSyncEnabled] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  type WatchState = {
    id: string;
    calendarId: string;
    expiration: string;
    hasSyncToken: boolean;
    createdAt: string;
  };
  const [watch, setWatch] = useState<WatchState | null>(null);
  const [watchPending, setWatchPending] = useState(false);

  const refreshWatchStatus = useCallback(async () => {
    try {
      const r = await api.interviews.syncStatus();
      setSyncEnabled(r.enabled);
      setWatch(r.watch);
    } catch {
      // Non-fatal: the calendar still renders without watch metadata.
    }
  }, []);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.interviews.list();
      setEvents(r.data);
      if (typeof r.googleSync === "boolean") setSyncEnabled(r.googleSync);
    } catch (err) {
      pushToast({
        title: "Couldn't load calendar",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    refetch();
    // interviewsVersion bumps whenever an interview is created via the global
    // Create modal — re-pull so the calendar stays in sync.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refetch, interviewsVersion]);

  useEffect(() => {
    refreshWatchStatus();
  }, [refreshWatchStatus]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Interview | null>(null);
  const [editorDefaultDate, setEditorDefaultDate] = useState<Date | undefined>(
    undefined,
  );

  function openCreate(prefillDate?: Date) {
    setEditingEvent(null);
    setEditorDefaultDate(prefillDate);
    setEditorOpen(true);
  }
  function openEdit(event: Interview) {
    setEditingEvent(event);
    setEditorDefaultDate(undefined);
    setEditorOpen(true);
  }

  const handleSaved = useCallback(
    (saved: Interview, opts: { created: boolean; stubLink?: boolean }) => {
      setEvents((prev) => {
        const idx = prev.findIndex((e) => e.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [...prev, saved];
      });
      pushToast({
        title: opts.created ? "Interview scheduled" : "Interview updated",
        body: opts.stubLink
          ? "Heads up: meeting link is a placeholder (no provider credentials configured)."
          : undefined,
        tone: "success",
      });
    },
    [pushToast],
  );

  const handleDeleted = useCallback(
    (id: string) => {
      setEvents((prev) => prev.filter((e) => e.id !== id));
      pushToast({ title: "Interview deleted", tone: "info" });
    },
    [pushToast],
  );

  async function handleToggleWatch() {
    if (syncEnabled === false) {
      pushToast({
        title: "Google sync not configured",
        body: "Set GOOGLE_OAUTH_* env vars to enable push notifications.",
        tone: "warn",
      });
      return;
    }
    setWatchPending(true);
    try {
      if (watch) {
        const r = await api.interviews.unsubscribeWatch();
        setWatch(null);
        pushToast({
          title: r.stopped ? "Unsubscribed" : "No active subscription",
          tone: "info",
        });
      } else {
        const r = await api.interviews.subscribeWatch();
        setWatch({
          id: r.watch.id,
          calendarId: r.watch.calendarId,
          expiration: r.watch.expiration,
          hasSyncToken: false,
          createdAt: new Date().toISOString(),
        });
        pushToast({
          title: "Subscribed to Google Calendar updates",
          body: `Expires ${relativeTime(r.watch.expiration)}`,
          tone: "success",
        });
      }
    } catch (err) {
      pushToast({
        title: watch ? "Unsubscribe failed" : "Subscribe failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    } finally {
      setWatchPending(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const r = await api.interviews.syncGoogle();
      if (!r.enabled) {
        pushToast({
          title: "Google sync not configured",
          body: "Set GOOGLE_OAUTH_* env vars to enable two-way sync.",
          tone: "warn",
        });
      } else {
        pushToast({
          title: "Sync complete",
          body: `Pulled ${r.pulled}, pushed ${r.pushed}${r.errors.length ? `, ${r.errors.length} errors` : ""}`,
          tone: r.errors.length ? "warn" : "success",
        });
        await refetch();
      }
    } catch (err) {
      pushToast({
        title: "Sync failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    } finally {
      setSyncing(false);
    }
  }

  const filteredEvents = useMemo(
    () => events.filter((i) => typeFilters.has(i.type)),
    [events, typeFilters],
  );

  function toggleType(t: InterviewType) {
    setTypeFilters((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  function goPrev() {
    if (view === "day") setCurrentDate(addDays(currentDate, -1));
    else if (view === "week") setCurrentDate(addWeeks(currentDate, -1));
    else setCurrentDate(addMonths(currentDate, -1));
  }
  function goNext() {
    if (view === "day") setCurrentDate(addDays(currentDate, 1));
    else if (view === "week") setCurrentDate(addWeeks(currentDate, 1));
    else setCurrentDate(addMonths(currentDate, 1));
  }
  function goToday() {
    setCurrentDate(new Date());
  }

  const rangeLabel = useMemo(() => {
    if (view === "day") return formatInTZ(currentDate, viewerTZ, "EEE, MMM d, yyyy");
    if (view === "week") {
      const ws = startOfWeek(currentDate, { weekStartsOn: 1 });
      const we = endOfWeek(currentDate, { weekStartsOn: 1 });
      const sameMonth =
        formatInTZ(ws, viewerTZ, "yyyy-MM") === formatInTZ(we, viewerTZ, "yyyy-MM");
      const sameYear =
        formatInTZ(ws, viewerTZ, "yyyy") === formatInTZ(we, viewerTZ, "yyyy");
      if (sameMonth)
        return `${formatInTZ(ws, viewerTZ, "MMM d")} – ${formatInTZ(we, viewerTZ, "d, yyyy")}`;
      if (sameYear)
        return `${formatInTZ(ws, viewerTZ, "MMM d")} – ${formatInTZ(we, viewerTZ, "MMM d, yyyy")}`;
      return `${formatInTZ(ws, viewerTZ, "MMM d, yyyy")} – ${formatInTZ(we, viewerTZ, "MMM d, yyyy")}`;
    }
    return formatInTZ(currentDate, viewerTZ, "MMMM yyyy");
  }, [view, currentDate, viewerTZ]);

  const weekDays = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(currentDate, { weekStartsOn: 1 }),
        end: endOfWeek(currentDate, { weekStartsOn: 1 }),
      }),
    [currentDate],
  );

  const dayEvents = useCallback(
    (d: Date) => {
      const key = dayKeyInTZ(d, viewerTZ);
      return filteredEvents
        .filter((i) => dayKeyInTZ(i.start, viewerTZ) === key)
        .sort(
          (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
        );
    },
    [filteredEvents, viewerTZ],
  );

  const todayKey = dayKeyInTZ(new Date(), viewerTZ);
  const todayEvents = useMemo(
    () =>
      events
        .filter((i) => dayKeyInTZ(i.start, viewerTZ) === todayKey)
        .sort(
          (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
        ),
    [events, viewerTZ, todayKey],
  );

  const weekEvents = useMemo(() => {
    const ws = startOfWeek(currentDate, { weekStartsOn: 1 });
    const we = endOfWeek(currentDate, { weekStartsOn: 1 });
    return events.filter((i) => {
      const d = new Date(i.start);
      return d >= ws && d <= we;
    });
  }, [events, currentDate]);

  const weekCompleted = weekEvents.filter((i) => i.status === "Completed").length;
  const weekUpcoming = weekEvents.filter((i) => i.status === "Scheduled").length;

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((i) => new Date(i.start).getTime() > Date.now())
        .sort(
          (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
        )
        .slice(0, 5),
    [events],
  );

  const recentFeedback = useMemo(
    () =>
      events
        .filter((i) => i.status === "Completed" && i.feedback)
        .sort((a, b) => new Date(b.end).getTime() - new Date(a.end).getTime())
        .slice(0, 4),
    [events],
  );

  const developers = TEAM.filter((t) => t.role === "developer");

  const nowOffset =
    clampPositiveMinutes(offsetMinutesInTZ(new Date().toISOString(), viewerTZ)) *
    PX_PER_MIN;
  const nowHour = parseInt(formatInTZ(new Date(), viewerTZ, "HH"), 10);
  const showNowLine = nowHour >= DAY_START_HOUR && nowHour < DAY_END_HOUR;

  return (
    <>
      <Head>
        <title>Calendar · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Calendar"
        subtitle="Interview scheduling, developer availability, recurring meetings"
        actions={
          <div className="flex items-center gap-2">
            <ViewToggle view={view} onChange={setView} />
            <Button size="sm" onClick={() => openCreate()}>
              <Plus className="w-3.5 h-3.5" />
              Schedule Interview
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Card className="p-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Previous"
                    onClick={goPrev}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label="Next"
                    onClick={goNext}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={goToday}
                    className="ml-1"
                  >
                    Today
                  </Button>
                </div>
                <div className="text-lg lg:text-xl font-bold text-ink-900 dark:text-ink-100 tracking-tight">
                  {rangeLabel}
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <TimezonePicker tz={viewerTZ} onChange={changeViewerTZ} />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSync}
                  disabled={syncing}
                  title={
                    syncEnabled === false
                      ? "Google sync not configured (GOOGLE_OAUTH_* env vars)"
                      : "Pull/push events to Google Calendar"
                  }
                >
                  {syncing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  Sync Google
                  {syncEnabled === false && (
                    <span className="ml-1 text-[10px] text-ink-400">(off)</span>
                  )}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleToggleWatch}
                  disabled={watchPending || syncEnabled === false}
                  title={
                    syncEnabled === false
                      ? "Google sync not configured (GOOGLE_OAUTH_* env vars)"
                      : watch
                      ? `Subscribed — expires ${relativeTime(watch.expiration)}`
                      : "Subscribe to push notifications from Google Calendar"
                  }
                >
                  {watchPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : watch ? (
                    <BellOff className="w-3.5 h-3.5" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )}
                  {watch ? "Unsubscribe" : "Subscribe"}
                </Button>
                {watch && (
                  <Badge tone="success" dot>
                    Live · expires {relativeTime(watch.expiration)}
                  </Badge>
                )}
                <div className="h-6 w-px bg-ink-200 dark:bg-white/10 hidden sm:block" />
                <ViewToggle view={view} onChange={setView} />
                <div className="h-6 w-px bg-ink-200 dark:bg-white/10 hidden sm:block" />
                <div className="flex items-center gap-1.5 flex-wrap">
                  {TYPES.map((t) => {
                    const active = typeFilters.has(t);
                    const s = TYPE_STYLES[t];
                    return (
                      <button
                        key={t}
                        onClick={() => toggleType(t)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition-all",
                          active
                            ? s.chip
                            : "bg-ink-50 text-ink-500 ring-ink-200 dark:bg-white/5 dark:text-ink-400 dark:ring-white/10 opacity-60 hover:opacity-100",
                        )}
                      >
                        <span className={cn("w-2 h-2 rounded-full", s.dot)} />
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
            <Card className="overflow-hidden">
              {loading && events.length === 0 ? (
                <div className="p-16 flex items-center justify-center text-ink-500 dark:text-ink-400">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  Loading events…
                </div>
              ) : view === "week" ? (
                <WeekView
                  days={weekDays}
                  dayEvents={dayEvents}
                  viewerTZ={viewerTZ}
                  nowOffset={nowOffset}
                  showNowLine={showNowLine}
                  onEventClick={openEdit}
                  onSlotClick={openCreate}
                />
              ) : view === "day" ? (
                <DayView
                  date={currentDate}
                  events={dayEvents(currentDate)}
                  viewerTZ={viewerTZ}
                  nowOffset={nowOffset}
                  showNowLine={showNowLine && isTodayInTZ(currentDate, viewerTZ)}
                  onEventClick={openEdit}
                  onCreateAt={openCreate}
                />
              ) : (
                <MonthView
                  date={currentDate}
                  filteredEvents={filteredEvents}
                  viewerTZ={viewerTZ}
                  onSelectDay={(d) => {
                    setCurrentDate(d);
                    setView("day");
                  }}
                />
              )}
            </Card>

            <div className="space-y-4">
              <Card>
                <CardHeader className="flex items-start justify-between">
                  <div>
                    <CardTitle>Today&apos;s interviews</CardTitle>
                    <CardSub>
                      {todayEvents.length} scheduled for{" "}
                      {formatInTZ(new Date(), viewerTZ, "EEE, MMM d")}
                    </CardSub>
                  </div>
                  <CalendarDays className="w-4 h-4 text-ink-400" />
                </CardHeader>
                <CardBody className="p-0">
                  {todayEvents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center px-6 py-10">
                      <div className="rounded-full bg-brand-50 dark:bg-brand-900/30 p-3 mb-3">
                        <CalendarDays className="w-5 h-5 text-brand-700 dark:text-brand-300" />
                      </div>
                      <div className="text-sm font-medium text-ink-900 dark:text-ink-100">
                        Nothing on the books today
                      </div>
                      <div className="text-xs text-ink-500 dark:text-ink-400 mt-1">
                        Enjoy the quiet — or schedule something new.
                      </div>
                    </div>
                  ) : (
                    <ul className="divide-y divide-ink-100 dark:divide-white/5">
                      {todayEvents.map((it) => {
                        const s = TYPE_STYLES[it.type];
                        return (
                          <li
                            key={it.id}
                            className="relative px-4 py-3 pl-5 cursor-pointer hover:bg-ink-50 dark:hover:bg-white/[0.03] transition-colors"
                            onClick={() => openEdit(it)}
                          >
                            <span
                              className={cn(
                                "absolute left-0 top-3 bottom-3 w-1 rounded-r",
                                s.bar,
                              )}
                            />
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-semibold text-ink-900 dark:text-ink-100">
                                {formatInTZ(it.start, viewerTZ, "h:mm a")}
                              </div>
                              <Badge tone={s.badge} className="text-[10px]">
                                {it.type}
                              </Badge>
                            </div>
                            <div className="mt-1 text-sm font-semibold text-ink-900 dark:text-ink-100 truncate">
                              {it.title}
                            </div>
                            <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-600 dark:text-ink-300">
                              <Avatar name={it.profileName} size={20} />
                              <span className="truncate">{it.profileName}</span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-xs text-ink-600 dark:text-ink-300">
                              <Avatar name={it.developer} size={20} />
                              <span className="truncate">{it.developer}</span>
                            </div>
                            {it.meetingLink && (
                              <div className="mt-2">
                                <a
                                  href={it.meetingLink}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="inline-flex items-center gap-1.5 h-7 px-2 text-[11px] rounded-md border border-ink-200 dark:border-white/10 text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-white/5"
                                >
                                  <Video className="w-3 h-3" />
                                  Join meeting
                                </a>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardBody>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Developer availability</CardTitle>
                  <CardSub>Live status</CardSub>
                </CardHeader>
                <CardBody className="p-0">
                  <ul className="divide-y divide-ink-100 dark:divide-white/5">
                    {developers.map((d) => {
                      const status = DEV_STATUS[d.name] ?? "Available";
                      return (
                        <li
                          key={d.id}
                          className="flex items-center gap-3 px-5 py-3"
                        >
                          <Avatar name={d.name} size={32} />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                              {d.name}
                            </div>
                            <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
                              {d.team}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1.5 text-xs text-ink-600 dark:text-ink-300">
                            <span
                              className={cn(
                                "w-2 h-2 rounded-full",
                                STATUS_DOT[status],
                              )}
                            />
                            {status}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </CardBody>
              </Card>

              <Card className="brand-gradient text-white border-transparent">
                <CardBody>
                  <div className="text-xs uppercase tracking-wider text-white/70 font-semibold">
                    This week
                  </div>
                  <div className="mt-2 flex items-end gap-3 flex-wrap">
                    <div>
                      <div className="text-2xl font-bold">{weekEvents.length}</div>
                      <div className="text-[11px] text-white/75">interviews</div>
                    </div>
                    <div className="h-8 w-px bg-white/20" />
                    <div>
                      <div className="text-2xl font-bold">{weekCompleted}</div>
                      <div className="text-[11px] text-white/75">completed</div>
                    </div>
                    <div className="h-8 w-px bg-white/20" />
                    <div>
                      <div className="text-2xl font-bold">{weekUpcoming}</div>
                      <div className="text-[11px] text-white/75">upcoming</div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Upcoming interviews</CardTitle>
                <CardSub>Next 5 scheduled across all profiles</CardSub>
              </CardHeader>
              <CardBody className="p-0">
                <Table>
                  <THead>
                    <TR className="hover:bg-transparent">
                      <TH>Time</TH>
                      <TH>Company</TH>
                      <TH>Profile</TH>
                      <TH>Developer</TH>
                      <TH>Type</TH>
                    </TR>
                  </THead>
                  <tbody>
                    {upcomingEvents.length === 0 && (
                      <TR>
                        <TD
                          colSpan={5}
                          className="text-center text-ink-500 dark:text-ink-400 py-8"
                        >
                          No upcoming interviews.
                        </TD>
                      </TR>
                    )}
                    {upcomingEvents.map((it) => {
                      const s = TYPE_STYLES[it.type];
                      return (
                        <TR
                          key={it.id}
                          className="cursor-pointer"
                          onClick={() => openEdit(it)}
                        >
                          <TD>
                            <div className="font-medium text-ink-900 dark:text-ink-100">
                              {formatInTZ(it.start, viewerTZ, "MMM d")}
                            </div>
                            <div className="text-xs text-ink-500 dark:text-ink-400">
                              {formatInTZ(it.start, viewerTZ, "h:mm a")}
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
                            <div className="flex items-center gap-2">
                              <Avatar name={it.developer} size={22} />
                              <span className="text-xs text-ink-700 dark:text-ink-200 truncate">
                                {it.developer}
                              </span>
                            </div>
                          </TD>
                          <TD>
                            <Badge tone={s.badge}>{it.type}</Badge>
                          </TD>
                        </TR>
                      );
                    })}
                  </tbody>
                </Table>
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent feedback</CardTitle>
                <CardSub>Latest developer notes from completed rounds</CardSub>
              </CardHeader>
              <CardBody className="p-0">
                {recentFeedback.length === 0 ? (
                  <div className="px-5 py-10 text-center text-sm text-ink-500 dark:text-ink-400">
                    No feedback recorded yet.
                  </div>
                ) : (
                  <ul className="divide-y divide-ink-100 dark:divide-white/5">
                    {recentFeedback.map((f) => {
                      const s = TYPE_STYLES[f.type];
                      return (
                        <li key={f.id} className="px-5 py-4">
                          <div className="flex items-start gap-3">
                            <Avatar name={f.developer} size={32} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-semibold text-ink-900 dark:text-ink-100">
                                  {f.developer}
                                </span>
                                <span className="text-xs text-ink-500 dark:text-ink-400">
                                  · {f.company}
                                </span>
                                <Badge tone={s.badge} className="text-[10px]">
                                  {f.type}
                                </Badge>
                              </div>
                              <p className="mt-1.5 text-xs text-ink-600 dark:text-ink-300 leading-relaxed">
                                <MessageSquare className="inline-block w-3 h-3 mr-1 -mt-0.5 text-ink-400" />
                                {f.feedback}
                              </p>
                              <div className="mt-2 flex items-center gap-2">
                                <Badge tone="success">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Completed
                                </Badge>
                                <span className="text-[11px] text-ink-500 dark:text-ink-400">
                                  {relativeTime(f.end)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      </MainLayout>

      <EventEditorDrawer
        open={editorOpen}
        event={editingEvent}
        defaultDate={editorDefaultDate}
        defaultTimezone={viewerTZ === "UTC" ? browserTimezone() : viewerTZ}
        onClose={() => setEditorOpen(false)}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
        onError={(body) =>
          pushToast({ title: "Couldn't save", body, tone: "danger" })
        }
      />
    </>
  );
}

function TimezonePicker({
  tz,
  onChange,
}: {
  tz: string;
  onChange: (tz: string) => void;
}) {
  const options = useMemo(() => {
    const base = [...COMMON_TIMEZONES];
    if (!base.includes(tz)) base.unshift(tz);
    return base;
  }, [tz]);
  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-ink-600 dark:text-ink-300">
      <Globe className="w-3.5 h-3.5 text-ink-400" />
      <select
        value={tz}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "h-7 rounded-md border border-ink-200 dark:border-white/10",
          "bg-white dark:bg-white/5 text-ink-700 dark:text-ink-200 text-xs px-2",
          "focus:outline-none focus:ring-2 focus:ring-brand-500/30",
        )}
        aria-label="Viewer timezone"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o} ({tzAbbrev(new Date(), o)})
          </option>
        ))}
      </select>
    </label>
  );
}

function ViewToggle({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (v: ViewMode) => void;
}) {
  const options: ViewMode[] = ["day", "week", "month"];
  return (
    <div className="inline-flex rounded-lg border border-ink-200 dark:border-white/10 bg-white dark:bg-white/5 p-0.5">
      {options.map((v) => {
        const active = view === v;
        return (
          <button
            key={v}
            onClick={() => onChange(v)}
            className={cn(
              "px-3 h-7 text-xs font-medium rounded-md capitalize transition-all",
              active
                ? "bg-brand-50 text-brand-800 ring-1 ring-brand-200 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-700/50"
                : "text-ink-600 dark:text-ink-300 hover:text-ink-900 dark:hover:text-ink-100",
            )}
          >
            {v}
          </button>
        );
      })}
    </div>
  );
}

function TimeGutter() {
  return (
    <div
      className="relative pointer-events-none select-none"
      style={{ height: GRID_HEIGHT }}
    >
      {Array.from({ length: HOURS + 1 }).map((_, i) => {
        const hour = DAY_START_HOUR + i;
        const display =
          hour === 12
            ? "12 PM"
            : hour === 24
            ? "12 AM"
            : hour > 12
            ? `${hour - 12} PM`
            : `${hour} AM`;
        return (
          <div
            key={i}
            className="absolute left-0 right-0 -translate-y-1/2 pr-2 text-right text-[10px] text-ink-400 dark:text-ink-500"
            style={{ top: i * HOUR_HEIGHT }}
          >
            {i === 0 ? "" : display}
          </div>
        );
      })}
    </div>
  );
}

function WeekView({
  days,
  dayEvents,
  viewerTZ,
  nowOffset,
  showNowLine,
  onEventClick,
  onSlotClick,
}: {
  days: Date[];
  dayEvents: (d: Date) => Interview[];
  viewerTZ: string;
  nowOffset: number;
  showNowLine: boolean;
  onEventClick: (e: Interview) => void;
  onSlotClick: (d: Date) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[820px]">
        <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-ink-100 dark:border-white/5 sticky top-0 bg-white dark:bg-[var(--color-bg-elev)] z-10">
          <div />
          {days.map((d) => {
            const today = isTodayInTZ(d, viewerTZ);
            return (
              <div
                key={d.toISOString()}
                className="px-2 py-2 text-center border-l border-ink-100 dark:border-white/5"
              >
                <div className="text-[10px] uppercase tracking-wide text-ink-500 dark:text-ink-400 font-medium">
                  {formatInTZ(d, viewerTZ, "EEE")}
                </div>
                <div className="mt-1 flex items-center justify-center">
                  <span
                    className={cn(
                      "inline-flex items-center justify-center w-7 h-7 rounded-full text-sm font-semibold",
                      today
                        ? "bg-brand-700 text-white"
                        : "text-ink-900 dark:text-ink-100",
                    )}
                  >
                    {formatInTZ(d, viewerTZ, "d")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-[60px_repeat(7,1fr)] relative">
          <div className="border-r border-ink-100 dark:border-white/5">
            <TimeGutter />
          </div>

          {days.map((d) => {
            const events = dayEvents(d);
            const today = isTodayInTZ(d, viewerTZ);
            return (
              <div
                key={d.toISOString()}
                className={cn(
                  "relative border-l border-ink-100 dark:border-white/5 group",
                  today && "bg-brand-50/30 dark:bg-brand-900/10",
                )}
                style={{ height: GRID_HEIGHT }}
                onDoubleClick={() => onSlotClick(d)}
              >
                {Array.from({ length: HOURS }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute left-0 right-0 border-t border-ink-100/70 dark:border-white/5"
                    style={{ top: i * HOUR_HEIGHT }}
                  />
                ))}

                {showNowLine && today && (
                  <div
                    className="absolute left-0 right-0 pointer-events-none z-20"
                    style={{ top: nowOffset }}
                  >
                    <div className="relative">
                      <div className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full bg-brand-600 shadow" />
                      <div className="h-px bg-brand-600" />
                    </div>
                  </div>
                )}

                {events.map((e, idx) => {
                  const startMin = clampPositiveMinutes(
                    offsetMinutesInTZ(e.start, viewerTZ),
                  );
                  const endMin = clampPositiveMinutes(
                    offsetMinutesInTZ(e.end, viewerTZ),
                  );
                  const durMin = Math.max(20, endMin - startMin);
                  const top = startMin * PX_PER_MIN;
                  const height = Math.min(GRID_HEIGHT - top, durMin * PX_PER_MIN);
                  const s = TYPE_STYLES[e.type];
                  return (
                    <button
                      key={e.id}
                      title={`${e.title} · ${formatInTZ(e.start, viewerTZ, "h:mm a")}`}
                      onClick={() => onEventClick(e)}
                      className={cn(
                        "absolute left-1 right-1 rounded-md border-l-2 px-1.5 py-1 text-left overflow-hidden",
                        "shadow-sm hover:shadow-md transition-shadow z-10 cursor-pointer",
                        s.block,
                      )}
                      style={{ top, height, marginLeft: idx * 4 }}
                    >
                      <div className="text-[10px] font-semibold leading-tight truncate">
                        {formatInTZ(e.start, viewerTZ, "h:mm a")}
                      </div>
                      <div className="text-[11px] font-semibold leading-tight truncate">
                        {e.title}
                      </div>
                      {height > 44 && (
                        <div className="mt-1 flex -space-x-1.5">
                          <Avatar name={e.profileName} size={16} ring />
                          <Avatar name={e.developer} size={16} ring />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DayView({
  date,
  events,
  viewerTZ,
  nowOffset,
  showNowLine,
  onEventClick,
  onCreateAt,
}: {
  date: Date;
  events: Interview[];
  viewerTZ: string;
  nowOffset: number;
  showNowLine: boolean;
  onEventClick: (e: Interview) => void;
  onCreateAt: (d: Date) => void;
}) {
  return (
    <div>
      <div className="grid grid-cols-[60px_1fr] border-b border-ink-100 dark:border-white/5 sticky top-0 bg-white dark:bg-[var(--color-bg-elev)] z-10">
        <div />
        <div className="px-4 py-3">
          <div className="text-[10px] uppercase tracking-wide text-ink-500 dark:text-ink-400 font-medium">
            {formatInTZ(date, viewerTZ, "EEEE")}
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold",
                isTodayInTZ(date, viewerTZ)
                  ? "bg-brand-700 text-white"
                  : "text-ink-900 dark:text-ink-100",
              )}
            >
              {formatInTZ(date, viewerTZ, "d")}
            </span>
            <span className="text-sm font-semibold text-ink-700 dark:text-ink-200">
              {formatInTZ(date, viewerTZ, "MMMM yyyy")}
            </span>
            <span className="text-xs text-ink-500 dark:text-ink-400 ml-2">
              · {events.length} interview{events.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[60px_1fr] relative">
        <div className="border-r border-ink-100 dark:border-white/5">
          <TimeGutter />
        </div>
        <div
          className={cn(
            "relative",
            isTodayInTZ(date, viewerTZ) && "bg-brand-50/30 dark:bg-brand-900/10",
          )}
          style={{ height: GRID_HEIGHT }}
          onDoubleClick={() => onCreateAt(date)}
        >
          {Array.from({ length: HOURS }).map((_, i) => (
            <div
              key={i}
              className="absolute left-0 right-0 border-t border-ink-100/70 dark:border-white/5"
              style={{ top: i * HOUR_HEIGHT }}
            />
          ))}

          {showNowLine && (
            <div
              className="absolute left-0 right-0 pointer-events-none z-20"
              style={{ top: nowOffset }}
            >
              <div className="relative">
                <div className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full bg-brand-600 shadow" />
                <div className="h-px bg-brand-600" />
              </div>
            </div>
          )}

          {events.map((e, idx) => {
            const startMin = clampPositiveMinutes(
              offsetMinutesInTZ(e.start, viewerTZ),
            );
            const endMin = clampPositiveMinutes(
              offsetMinutesInTZ(e.end, viewerTZ),
            );
            const durMin = Math.max(30, endMin - startMin);
            const top = startMin * PX_PER_MIN;
            const height = Math.min(GRID_HEIGHT - top, durMin * PX_PER_MIN);
            const s = TYPE_STYLES[e.type];
            return (
              <button
                key={e.id}
                onClick={() => onEventClick(e)}
                className={cn(
                  "absolute left-3 rounded-lg border-l-4 px-3 py-2 shadow-sm hover:shadow-md transition-shadow z-10 cursor-pointer text-left",
                  s.block,
                )}
                style={{ top, height, right: 12, marginLeft: idx * 6 }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold opacity-80">
                      {formatInTZ(e.start, viewerTZ, "h:mm a")} – {formatInTZ(e.end, viewerTZ, "h:mm a")}
                    </div>
                    <div className="text-sm font-bold truncate">{e.title}</div>
                    <div className="mt-0.5 text-xs opacity-80 truncate">
                      {e.company} · {e.profileName}
                    </div>
                  </div>
                  <Video className="w-3.5 h-3.5 opacity-70 shrink-0" />
                </div>
                {height > 70 && (
                  <div className="mt-2 flex items-center gap-2">
                    <Avatar name={e.developer} size={18} />
                    <span className="text-[11px] opacity-90 truncate">
                      {e.developer}
                    </span>
                    <Badge tone={s.badge} className="ml-auto text-[10px]">
                      {e.type}
                    </Badge>
                  </div>
                )}
                {height > 110 && e.notes && (
                  <div className="mt-1.5 text-[11px] opacity-75 line-clamp-2">
                    {e.notes}
                  </div>
                )}
              </button>
            );
          })}

          {events.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                <Clock className="w-6 h-6 mx-auto text-ink-300 dark:text-ink-600" />
                <div className="mt-2 text-sm font-medium text-ink-500 dark:text-ink-400">
                  No interviews scheduled
                </div>
                <div className="text-xs text-ink-400 dark:text-ink-500">
                  Double-click to schedule one.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MonthView({
  date,
  filteredEvents,
  viewerTZ,
  onSelectDay,
}: {
  date: Date;
  filteredEvents: Interview[];
  viewerTZ: string;
  onSelectDay: (d: Date) => void;
}) {
  const gridStart = startOfWeek(startOfMonth(date), { weekStartsOn: 1 });
  const gridEnd = endOfWeek(endOfMonth(date), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const monthKey = formatInTZ(date, viewerTZ, "yyyy-MM");

  return (
    <div>
      <div className="grid grid-cols-7 border-b border-ink-100 dark:border-white/5">
        {weekdays.map((w) => (
          <div
            key={w}
            className="px-2 py-2 text-[10px] uppercase tracking-wide font-semibold text-ink-500 dark:text-ink-400 text-center"
          >
            {w}
          </div>
        ))}
      </div>
      <div
        className="grid grid-cols-7"
        style={{ gridAutoRows: "minmax(110px, 1fr)" }}
      >
        {days.map((d) => {
          const inMonth = formatInTZ(d, viewerTZ, "yyyy-MM") === monthKey;
          const today = isTodayInTZ(d, viewerTZ);
          const dayKey = dayKeyInTZ(d, viewerTZ);
          const events = filteredEvents
            .filter((i) => dayKeyInTZ(i.start, viewerTZ) === dayKey)
            .sort(
              (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
            );
          return (
            <button
              key={d.toISOString()}
              onClick={() => onSelectDay(d)}
              className={cn(
                "relative text-left p-2 border-l border-b border-ink-100 dark:border-white/5 transition-colors group",
                !inMonth && "bg-ink-50/30 dark:bg-white/[0.015]",
                today && "bg-brand-50/40 dark:bg-brand-900/15",
                "hover:bg-ink-50 dark:hover:bg-white/[0.03]",
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-semibold",
                    today
                      ? "bg-brand-700 text-white"
                      : inMonth
                      ? "text-ink-900 dark:text-ink-100"
                      : "text-ink-400 dark:text-ink-500",
                  )}
                >
                  {formatInTZ(d, viewerTZ, "d")}
                </span>
                {events.length > 0 && (
                  <span className="text-[10px] text-ink-500 dark:text-ink-400 font-medium">
                    {events.length}
                  </span>
                )}
              </div>
              <div className="mt-1 space-y-1">
                {events.slice(0, 3).map((e) => {
                  const s = TYPE_STYLES[e.type];
                  return (
                    <div
                      key={e.id}
                      className={cn(
                        "truncate rounded px-1.5 py-0.5 text-[10px] font-medium border-l-2",
                        s.block,
                      )}
                    >
                      <span className="opacity-75">
                        {formatInTZ(e.start, viewerTZ, "h:mm")}
                      </span>{" "}
                      {e.company}
                    </div>
                  );
                })}
                {events.length > 3 && (
                  <div className="text-[10px] text-ink-500 dark:text-ink-400 font-medium px-1">
                    +{events.length - 3} more
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
