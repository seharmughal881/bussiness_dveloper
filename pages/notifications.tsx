import { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import {
  Bell,
  Calendar,
  Users,
  Target,
  ClipboardList,
  Settings,
  CheckCheck,
  X,
} from "lucide-react";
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
import { cn, relativeTime } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types";
import { useApi } from "@/lib/api";

type Tab = "All" | "Unread" | "Interviews" | "Leads" | "Goals" | "Follow-ups";

const TYPE_ICONS: Record<NotificationItem["type"], React.ComponentType<{ className?: string }>> = {
  interview: Calendar,
  lead: Users,
  goal: Target,
  follow_up: ClipboardList,
  system: Bell,
};

const TYPE_TONES: Record<NotificationItem["type"], string> = {
  interview: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  lead: "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200",
  goal: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  follow_up: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  system: "bg-ink-100 text-ink-700 dark:bg-white/5 dark:text-ink-200",
};

function filterByTab(items: NotificationItem[], tab: Tab): NotificationItem[] {
  switch (tab) {
    case "All":
      return items;
    case "Unread":
      return items.filter((n) => !n.read);
    case "Interviews":
      return items.filter((n) => n.type === "interview");
    case "Leads":
      return items.filter((n) => n.type === "lead");
    case "Goals":
      return items.filter((n) => n.type === "goal");
    case "Follow-ups":
      return items.filter((n) => n.type === "follow_up");
  }
}

interface Pref {
  label: string;
  email: boolean;
  inApp: boolean;
  slack: boolean;
}

interface NotificationListResponse {
  data: NotificationItem[];
  unreadCount: number;
}

export default function NotificationsPage() {
  const { data, loading, error, refetch } = useApi<NotificationListResponse>(
    "/api/notifications",
  );
  const [items, setItems] = useState<NotificationItem[]>([]);
  useEffect(() => {
    if (data?.data) setItems(data.data);
  }, [data]);
  const [tab, setTab] = useState<Tab>("All");

  const [prefs, setPrefs] = useState<Pref[]>([
    { label: "Interviews", email: true, inApp: true, slack: false },
    { label: "Leads", email: true, inApp: true, slack: false },
    { label: "Goals", email: false, inApp: true, slack: false },
    { label: "Follow-ups", email: true, inApp: true, slack: false },
    { label: "System", email: false, inApp: true, slack: false },
  ]);

  const counts: Record<Tab, number> = useMemo(
    () => ({
      All: items.length,
      Unread: items.filter((n) => !n.read).length,
      Interviews: items.filter((n) => n.type === "interview").length,
      Leads: items.filter((n) => n.type === "lead").length,
      Goals: items.filter((n) => n.type === "goal").length,
      "Follow-ups": items.filter((n) => n.type === "follow_up").length,
    }),
    [items]
  );

  const filtered = useMemo(() => filterByTab(items, tab), [items, tab]);

  const markAllRead = async () => {
    // Optimistic — re-fetch on settle to reconcile with the server.
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch("/api/notifications?all=true", { method: "PATCH" });
    } finally {
      refetch();
    }
  };
  const markRead = async (id: string) => {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, { method: "PATCH" });
    } finally {
      refetch();
    }
  };
  const dismiss = async (id: string) => {
    // Optimistic remove; if the API rejects, refetch to restore.
    setItems((prev) => prev.filter((n) => n.id !== id));
    try {
      const r = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!r.ok) refetch();
    } catch {
      refetch();
    }
  };

  const togglePref = (idx: number, key: keyof Omit<Pref, "label">) => {
    setPrefs((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [key]: !p[key] } : p))
    );
  };

  const tabs: Tab[] = ["All", "Unread", "Interviews", "Leads", "Goals", "Follow-ups"];

  return (
    <>
      <Head>
        <title>Notifications · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Notifications"
        subtitle="All system alerts, follow-ups, and updates"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read
            </Button>
            <Button variant="outline" size="sm">
              <Settings className="w-3.5 h-3.5" />
              Preferences
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
          <div className="space-y-4">
            {/* Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {tabs.map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "inline-flex items-center gap-2 h-8 px-3 rounded-full text-xs font-medium transition-colors",
                    tab === t
                      ? "bg-brand-700 text-white"
                      : "bg-white dark:bg-white/5 text-ink-600 dark:text-ink-300 border border-ink-200 dark:border-white/10 hover:bg-ink-50 dark:hover:bg-white/10"
                  )}
                >
                  {t}
                  <span className={cn("inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full text-[10px] font-bold",
                    tab === t ? "bg-white/20 text-white" : "bg-ink-100 dark:bg-white/10 text-ink-700 dark:text-ink-200")}>
                    {counts[t]}
                  </span>
                </button>
              ))}
            </div>

            {/* List */}
            <Card>
              <CardBody className="p-0">
                {error ? (
                  <div className="p-10 text-center text-sm text-rose-600 dark:text-rose-300">
                    Failed to load notifications: {error}
                  </div>
                ) : loading && items.length === 0 ? (
                  <div className="p-10 text-center text-sm text-ink-500 dark:text-ink-400">
                    Loading notifications…
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="p-10 text-center text-sm text-ink-500 dark:text-ink-400">
                    <Bell className="w-10 h-10 mx-auto mb-2 text-ink-300 dark:text-ink-500" />
                    No notifications in this view.
                  </div>
                ) : (
                  <ul className="divide-y divide-ink-100 dark:divide-white/5">
                    {filtered.map((n) => {
                      const Icon = TYPE_ICONS[n.type];
                      return (
                        <li
                          key={n.id}
                          className={cn(
                            "group flex items-start gap-3 px-5 py-4 transition-colors",
                            !n.read && "bg-brand-50/40 dark:bg-brand-900/15"
                          )}
                        >
                          <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-full shrink-0", TYPE_TONES[n.type])}>
                            <Icon className="w-4 h-4" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-ink-900 dark:text-ink-100">{n.title}</span>
                              {!n.read && <span className="w-2 h-2 rounded-full bg-brand-600" />}
                              <Badge tone={
                                n.type === "interview" ? "warn" :
                                n.type === "lead" ? "brand" :
                                n.type === "goal" ? "danger" :
                                n.type === "follow_up" ? "info" : "neutral"
                              }>
                                {n.type.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="mt-1 text-sm text-ink-600 dark:text-ink-300">{n.body}</p>
                            <div className="mt-2 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                              {!n.read && (
                                <button
                                  onClick={() => markRead(n.id)}
                                  className="text-xs font-medium text-brand-700 dark:text-brand-300 hover:underline"
                                >
                                  Mark read
                                </button>
                              )}
                              <button
                                onClick={() => dismiss(n.id)}
                                className="text-xs font-medium text-ink-500 dark:text-ink-400 hover:underline"
                              >
                                Dismiss
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <span className="text-xs text-ink-500 dark:text-ink-400 whitespace-nowrap">{relativeTime(n.at)}</span>
                            <button
                              onClick={() => dismiss(n.id)}
                              className="opacity-0 group-hover:opacity-100 text-ink-400 hover:text-ink-700 dark:hover:text-ink-200 transition"
                              aria-label="Dismiss"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Preferences side card */}
          <Card>
            <CardHeader>
              <CardTitle>Preferences</CardTitle>
              <CardSub>Choose how you get notified per category</CardSub>
            </CardHeader>
            <CardBody className="space-y-4">
              {prefs.map((p, idx) => (
                <div key={p.label} className="rounded-lg border border-ink-200 dark:border-white/10 p-3">
                  <div className="text-sm font-semibold text-ink-900 dark:text-ink-100 mb-2.5">{p.label}</div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => togglePref(idx, "email")}
                      className={cn(
                        "h-8 rounded-md text-[11px] font-medium transition",
                        p.email
                          ? "bg-brand-700 text-white"
                          : "bg-ink-100 dark:bg-white/5 text-ink-600 dark:text-ink-300"
                      )}
                    >
                      Email
                    </button>
                    <button
                      onClick={() => togglePref(idx, "inApp")}
                      className={cn(
                        "h-8 rounded-md text-[11px] font-medium transition",
                        p.inApp
                          ? "bg-brand-700 text-white"
                          : "bg-ink-100 dark:bg-white/5 text-ink-600 dark:text-ink-300"
                      )}
                    >
                      In-app
                    </button>
                    <button
                      disabled
                      className="h-8 rounded-md text-[11px] font-medium bg-ink-100 dark:bg-white/5 text-ink-400 dark:text-ink-500 cursor-not-allowed"
                      title="Coming soon"
                    >
                      Slack
                    </button>
                  </div>
                </div>
              ))}
              <div className="text-[11px] text-ink-500 dark:text-ink-400 leading-relaxed">
                Slack integration is coming soon. Email delivery uses your primary address.
              </div>
            </CardBody>
          </Card>
        </div>
      </MainLayout>
    </>
  );
}
