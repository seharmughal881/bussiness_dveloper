import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  Search,
  LayoutDashboard,
  Briefcase,
  Kanban,
  Calendar as CalendarIcon,
  Users,
  UserCog,
  BarChart3,
  Target,
  Activity,
  Bell,
  MessageSquare,
  FolderOpen,
  FileText,
  Settings,
  Plus,
  Sun,
  ArrowRight,
  Building2,
  CalendarPlus,
  type LucideIcon,
} from "lucide-react";
import { Input } from "@/components/ui/Input";
import { useTheme } from "@/components/layout/ThemeProvider";
import { useApi } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Application, Interview, Lead, Profile } from "@/lib/types";

type ItemAction =
  | { kind: "navigate"; href: string }
  | { kind: "drawer"; type: "application" | "lead" | "profile" | "interview"; id: string }
  | { kind: "create"; type: "application" | "lead" | "interview" | "profile" | "goal" }
  | { kind: "theme" };

interface PaletteItem {
  id: string;
  label: string;
  meta?: string;
  icon: LucideIcon;
  action: ItemAction;
}

interface Group {
  key: string;
  label: string;
  items: PaletteItem[];
}

const NAV_ITEMS: PaletteItem[] = [
  { id: "nav-dashboard", label: "Dashboard", icon: LayoutDashboard, action: { kind: "navigate", href: "/dashboard" } },
  { id: "nav-applications", label: "Applications", icon: Briefcase, action: { kind: "navigate", href: "/applications" } },
  { id: "nav-leads", label: "Leads", icon: Kanban, action: { kind: "navigate", href: "/leads" } },
  { id: "nav-calendar", label: "Calendar", icon: CalendarIcon, action: { kind: "navigate", href: "/calendar" } },
  { id: "nav-profiles", label: "Profiles", icon: Users, action: { kind: "navigate", href: "/profiles" } },
  { id: "nav-developer", label: "Developer", icon: UserCog, action: { kind: "navigate", href: "/developer" } },
  { id: "nav-analytics", label: "Analytics", icon: BarChart3, action: { kind: "navigate", href: "/analytics" } },
  { id: "nav-goals", label: "Goals", icon: Target, action: { kind: "navigate", href: "/goals" } },
  { id: "nav-activity", label: "Activity", icon: Activity, action: { kind: "navigate", href: "/activity" } },
  { id: "nav-notifications", label: "Notifications", icon: Bell, action: { kind: "navigate", href: "/notifications" } },
  { id: "nav-communications", label: "Communications", icon: MessageSquare, action: { kind: "navigate", href: "/communications" } },
  { id: "nav-files", label: "Files", icon: FolderOpen, action: { kind: "navigate", href: "/files" } },
  { id: "nav-reports", label: "Reports", icon: FileText, action: { kind: "navigate", href: "/reports" } },
  { id: "nav-settings", label: "Settings", icon: Settings, action: { kind: "navigate", href: "/settings" } },
];

const ACTION_ITEMS: PaletteItem[] = [
  { id: "action-new-app", label: "New Application", icon: Plus, action: { kind: "create", type: "application" } },
  { id: "action-new-lead", label: "New Lead", icon: Plus, action: { kind: "create", type: "lead" } },
  { id: "action-new-interview", label: "New Interview", icon: CalendarPlus, action: { kind: "create", type: "interview" } },
  { id: "action-toggle-theme", label: "Toggle theme", icon: Sun, action: { kind: "theme" } },
];

const RESULT_LIMIT = 5;

export function CommandPalette({
  open,
  onClose,
  onOpenDrawer,
  onOpenCreate,
}: {
  open: boolean;
  onClose: () => void;
  onOpenDrawer: (
    type: "application" | "lead" | "profile" | "interview",
    id: string
  ) => void;
  onOpenCreate: (
    type: "application" | "lead" | "interview" | "profile" | "goal"
  ) => void;
}) {
  const router = useRouter();
  const { toggle } = useTheme();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Debounce the query so we don't fire a fetch on every keystroke. 200ms is
  // the sweet spot — feels live but coalesces fast typing.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => clearTimeout(t);
  }, [query]);

  // Reset state when opening
  useEffect(() => {
    if (open) {
      setQuery("");
      setDebouncedQuery("");
      setActiveIdx(0);
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Body lock
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  // Skip the fetches entirely until the palette is open AND there's a query —
  // there's no value in pulling the full list just to filter client-side.
  const fetchUrl = (path: string, q: string) =>
    open && q.length >= 2 ? `${path}?q=${encodeURIComponent(q)}&pageSize=${RESULT_LIMIT}` : null;

  const { data: appsResp } = useApi<{ data: Application[] }>(
    fetchUrl("/api/applications", debouncedQuery),
    [debouncedQuery],
  );
  const { data: leadsResp } = useApi<{ data: Lead[] }>(
    fetchUrl("/api/leads", debouncedQuery),
    [debouncedQuery],
  );
  const { data: profilesResp } = useApi<{ data: Profile[] }>(
    fetchUrl("/api/profiles", debouncedQuery),
    [debouncedQuery],
  );
  const { data: interviewsResp } = useApi<{ data: Interview[] }>(
    fetchUrl("/api/interviews", debouncedQuery),
    [debouncedQuery],
  );

  const groups = useMemo<Group[]>(() => {
    const q = debouncedQuery.toLowerCase();
    const match = (s: string) => !q || s.toLowerCase().includes(q);

    const navGroup: Group = {
      key: "nav",
      label: "Navigate",
      items: NAV_ITEMS.filter((n) => match(n.label)).slice(0, RESULT_LIMIT),
    };

    const profileGroup: Group = {
      key: "profiles",
      label: "Profiles",
      items: (profilesResp?.data ?? []).slice(0, RESULT_LIMIT).map<PaletteItem>((p) => ({
        id: `profile-${p.id}`,
        label: p.name,
        meta: p.skills.slice(0, 3).join(", "),
        icon: Users,
        action: { kind: "drawer", type: "profile", id: p.id },
      })),
    };

    const appGroup: Group = {
      key: "applications",
      label: "Applications",
      items: (appsResp?.data ?? []).slice(0, RESULT_LIMIT).map<PaletteItem>((a) => ({
        id: `app-${a.id}`,
        label: `${a.company} — ${a.jobTitle}`,
        meta: a.status,
        icon: Briefcase,
        action: { kind: "drawer", type: "application", id: a.id },
      })),
    };

    const leadGroup: Group = {
      key: "leads",
      label: "Leads",
      items: (leadsResp?.data ?? []).slice(0, RESULT_LIMIT).map<PaletteItem>((l) => ({
        id: `lead-${l.id}`,
        label: `${l.company} — ${l.contactName}`,
        meta: l.stage,
        icon: Building2,
        action: { kind: "drawer", type: "lead", id: l.id },
      })),
    };

    const interviewGroup: Group = {
      key: "interviews",
      label: "Interviews",
      items: (interviewsResp?.data ?? []).slice(0, RESULT_LIMIT).map<PaletteItem>((i) => ({
        id: `int-${i.id}`,
        label: i.title,
        meta: `${i.type} · ${new Date(i.start).toLocaleDateString()}`,
        icon: CalendarIcon,
        action: { kind: "drawer", type: "interview", id: i.id },
      })),
    };

    const actionGroup: Group = {
      key: "actions",
      label: "Actions",
      items: ACTION_ITEMS.filter((a) => match(a.label)).slice(0, RESULT_LIMIT),
    };

    return [navGroup, profileGroup, appGroup, leadGroup, interviewGroup, actionGroup].filter(
      (g) => g.items.length > 0,
    );
  }, [debouncedQuery, appsResp, leadsResp, profilesResp, interviewsResp]);

  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => {
    if (activeIdx >= flatItems.length) setActiveIdx(0);
  }, [flatItems.length, activeIdx]);

  function runItem(item: PaletteItem) {
    const a = item.action;
    onClose();
    if (a.kind === "navigate") {
      router.push(a.href);
    } else if (a.kind === "drawer") {
      onOpenDrawer(a.type, a.id);
    } else if (a.kind === "create") {
      onOpenCreate(a.type);
    } else if (a.kind === "theme") {
      toggle();
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (flatItems.length === 0 ? 0 : (i + 1) % flatItems.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) =>
        flatItems.length === 0 ? 0 : (i - 1 + flatItems.length) % flatItems.length,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = flatItems[activeIdx];
      if (item) runItem(item);
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  if (!open) return null;

  let globalIdx = -1;

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 z-40 bg-ink-900/40 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className={cn("fixed top-24 left-1/2 -translate-x-1/2 w-full max-w-[640px] z-50 px-4")}
      >
        <div
          className={cn(
            "rounded-2xl shadow-[var(--shadow-pop)]",
            "bg-white dark:bg-[var(--color-bg-elev)]",
            "border border-ink-200 dark:border-white/10",
            "overflow-hidden",
          )}
          onKeyDown={onKeyDown}
        >
          <div className="border-b border-ink-100 dark:border-white/5">
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(0);
              }}
              icon={<Search className="w-4 h-4" />}
              placeholder="Search applications, leads, profiles, or jump to…"
              className={cn(
                "h-12 border-0 bg-transparent dark:bg-transparent rounded-none",
                "focus:ring-0 focus:border-0 text-sm",
              )}
              autoFocus
            />
          </div>

          <div ref={listRef} className="max-h-[60vh] overflow-y-auto py-2">
            {groups.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-ink-500 dark:text-ink-400">
                {debouncedQuery.length < 2
                  ? "Start typing to search…"
                  : `No results for "${debouncedQuery}"`}
              </div>
            ) : (
              groups.map((g) => (
                <div key={g.key} className="px-2 py-1.5">
                  <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400">
                    {g.label}
                  </div>
                  <ul>
                    {g.items.map((item) => {
                      globalIdx += 1;
                      const isActive = globalIdx === activeIdx;
                      const Icon = item.icon;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIdx(globalIdx)}
                            onClick={() => runItem(item)}
                            className={cn(
                              "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left text-sm transition-colors",
                              isActive
                                ? "bg-brand-50 dark:bg-brand-900/40 text-brand-900 dark:text-brand-100"
                                : "text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-white/5",
                            )}
                          >
                            <Icon
                              className={cn(
                                "w-4 h-4 shrink-0",
                                isActive
                                  ? "text-brand-700 dark:text-brand-300"
                                  : "text-ink-400",
                              )}
                            />
                            <span className="flex-1 truncate font-medium">{item.label}</span>
                            {item.meta && (
                              <span className="text-[11px] text-ink-500 dark:text-ink-400 truncate max-w-[180px]">
                                {item.meta}
                              </span>
                            )}
                            {isActive && (
                              <ArrowRight className="w-3.5 h-3.5 text-brand-700 dark:text-brand-300 shrink-0" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-ink-100 dark:border-white/5 px-4 py-2.5 flex items-center gap-3 text-[11px] text-ink-500 dark:text-ink-400">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-ink-100 dark:bg-white/10 font-semibold text-[10px]">↑↓</kbd>{" "}
              navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-ink-100 dark:bg-white/10 font-semibold text-[10px]">↵</kbd>{" "}
              select
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-ink-100 dark:bg-white/10 font-semibold text-[10px]">esc</kbd>{" "}
              close
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
