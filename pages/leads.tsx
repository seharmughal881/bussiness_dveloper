import { useCallback, useMemo, useRef, useState, DragEvent } from "react";
import {
  Plus,
  DollarSign,
  Users,
  Sparkles,
  Activity,
  TrendingUp,
  Trophy,
  Mail,
  Trash2,
  LayoutGrid,
  List as ListIcon,
  Clock,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Loader2,
} from "lucide-react";
import { differenceInDays, parseISO } from "date-fns";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, CardTitle, CardSub } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Select } from "@/components/ui/Input";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { LeadDrawer } from "@/components/drawers/LeadDrawer";
import { PROFILES } from "@/lib/mock";
import { Lead, LeadStage } from "@/lib/types";
import { api, useApi } from "@/lib/api";
import { cn, relativeTime, formatNumber } from "@/lib/utils";
import { useUI } from "@/components/ui-context/UIProvider";

type LeadPatch = Partial<
  Pick<Lead, "stage" | "priority" | "notes" | "nextFollowUp" | "lastActivity">
>;

interface LeadListResponse {
  data: Lead[];
  count: number;
  page?: number;
  pageSize?: number;
  totalValue: number;
  byStage: Record<string, number>;
}

const STAGES: LeadStage[] = [
  "New Lead",
  "Contacted",
  "Screening",
  "Technical Interview",
  "Client Interview",
  "Final Round",
  "Offer",
  "Won",
  "Lost",
];

const PROFILE_OPTIONS = ["All", ...PROFILES.map((p) => p.name)];

const STAGE_BORDER: Record<LeadStage, string> = {
  "New Lead": "border-l-sky-500",
  "Contacted": "border-l-ink-400",
  "Screening": "border-l-brand-500",
  "Technical Interview": "border-l-violet-500",
  "Client Interview": "border-l-amber-500",
  "Final Round": "border-l-pink-500",
  "Offer": "border-l-emerald-500",
  "Won": "border-l-emerald-600",
  "Lost": "border-l-rose-500",
};

const STAGE_DOT: Record<LeadStage, string> = {
  "New Lead": "bg-sky-500",
  "Contacted": "bg-ink-400",
  "Screening": "bg-brand-500",
  "Technical Interview": "bg-violet-500",
  "Client Interview": "bg-amber-500",
  "Final Round": "bg-pink-500",
  "Offer": "bg-emerald-500",
  "Won": "bg-emerald-600",
  "Lost": "bg-rose-500",
};

const PRIORITY_TONE: Record<Lead["priority"], "danger" | "warn" | "neutral"> = {
  High: "danger",
  Medium: "warn",
  Low: "neutral",
};

function PipelineStat({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="flex items-center gap-3 px-5 first:pl-0 last:pr-0">
      <div className="p-2 rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300 shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-xs font-medium text-ink-500 dark:text-ink-400 uppercase tracking-wide">
          {label}
        </div>
        <div className="text-lg font-semibold text-ink-900 dark:text-ink-100 leading-tight mt-0.5">
          {value}
        </div>
        {sub && <div className="text-[11px] text-ink-500 dark:text-ink-400">{sub}</div>}
      </div>
    </div>
  );
}

type SortKey =
  | "company"
  | "stage"
  | "priority"
  | "value"
  | "followUp"
  | "lastActivity";

function SortableTH({
  label,
  column,
  sortKey,
  sortDir,
  onSort,
  align,
}: {
  label: string;
  column: SortKey;
  sortKey: SortKey;
  sortDir: "asc" | "desc";
  onSort: (k: SortKey) => void;
  align?: "left" | "right";
}) {
  const active = sortKey === column;
  const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TH className={align === "right" ? "text-right" : undefined}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={cn(
          "inline-flex items-center gap-1 hover:text-ink-700 dark:hover:text-ink-200 transition-colors",
          active && "text-ink-900 dark:text-ink-100"
        )}
      >
        <span>{label}</span>
        <Icon className={cn("w-3 h-3", active ? "opacity-100" : "opacity-40")} />
      </button>
    </TH>
  );
}

function LeadCard({
  lead,
  onDragStart,
  isDragging,
  onOpen,
  onDelete,
}: {
  lead: Lead;
  onDragStart: (e: DragEvent<HTMLDivElement>, id: string) => void;
  isDragging: boolean;
  onOpen: (id: string) => void;
  onDelete: (lead: Lead) => void;
}) {
  const daysToFollowUp = lead.nextFollowUp
    ? differenceInDays(parseISO(lead.nextFollowUp), new Date())
    : null;
  // Track whether a drag actually started (so click won't fire after dragging)
  const draggedRef = useRef(false);

  return (
    <div
      draggable
      onDragStart={(e) => {
        draggedRef.current = true;
        onDragStart(e, lead.id);
      }}
      onDragEnd={() => {
        // Reset shortly after so any pending click is ignored
        setTimeout(() => {
          draggedRef.current = false;
        }, 0);
      }}
      onClick={() => {
        if (!draggedRef.current) onOpen(lead.id);
      }}
      className={cn(
        "group rounded-xl bg-white dark:bg-[var(--color-bg-elev)]",
        "border border-ink-200 dark:border-white/10 border-l-4",
        STAGE_BORDER[lead.stage],
        "p-3 cursor-pointer active:cursor-grabbing",
        "shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all",
        isDragging && "opacity-40 rotate-1"
      )}
    >
      {/* Top row */}
      <div className="flex items-start justify-between gap-2">
        <div className="font-semibold text-sm text-ink-900 dark:text-ink-100 truncate">
          {lead.company}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Badge tone={PRIORITY_TONE[lead.priority]} className="text-[10px] px-1.5 py-0">
            {lead.priority}
          </Badge>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(lead);
            }}
            aria-label="Delete lead"
            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-300"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Contact */}
      <div className="mt-1">
        <div className="text-xs font-medium text-ink-700 dark:text-ink-200">
          {lead.contactName}
        </div>
        <a
          href={`mailto:${lead.contactEmail}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 text-[11px] text-brand-700 dark:text-brand-300 hover:underline truncate max-w-full"
        >
          <Mail className="w-3 h-3 shrink-0" />
          <span className="truncate">{lead.contactEmail}</span>
        </a>
      </div>

      {/* Tags */}
      {lead.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {lead.tags.slice(0, 3).map((tag) => (
            <Badge key={tag} tone="brand" className="text-[10px] px-1.5 py-0">
              {tag}
            </Badge>
          ))}
        </div>
      )}

      {/* Value */}
      <div className="mt-2 flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
        <DollarSign className="w-3.5 h-3.5" />
        <span>${Math.round(lead.estimatedValue / 1000)}k</span>
      </div>

      {/* Profile + Dev */}
      <div className="mt-2.5 pt-2.5 border-t border-ink-100 dark:border-white/5 space-y-1.5">
        <div className="flex items-center gap-1.5 text-[11px] text-ink-600 dark:text-ink-300">
          <Avatar name={lead.profileName} size={16} />
          <span className="text-ink-500 dark:text-ink-400">Profile:</span>
          <span className="font-medium truncate">{lead.profileName.split(" ")[0]}</span>
        </div>
        {lead.assignedDev && (
          <div className="flex items-center gap-1.5 text-[11px] text-ink-600 dark:text-ink-300">
            <Avatar name={lead.assignedDev} size={16} />
            <span className="text-ink-500 dark:text-ink-400">Dev:</span>
            <span className="font-medium truncate">{lead.assignedDev.split(" ")[0]}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-2.5 pt-2 border-t border-ink-100 dark:border-white/5 flex items-center justify-between gap-2">
        {daysToFollowUp !== null && (
          <div
            className={cn(
              "inline-flex items-center gap-1 text-[10px] font-medium",
              daysToFollowUp <= 0
                ? "text-rose-600 dark:text-rose-400"
                : daysToFollowUp <= 1
                ? "text-amber-600 dark:text-amber-400"
                : "text-ink-500 dark:text-ink-400"
            )}
          >
            <Clock className="w-3 h-3" />
            {daysToFollowUp <= 0
              ? "Follow-up overdue"
              : `Follow-up in ${daysToFollowUp}d`}
          </div>
        )}
        <div className="text-[10px] text-ink-400 dark:text-ink-500 ml-auto">
          {relativeTime(lead.lastActivity)}
        </div>
      </div>
    </div>
  );
}

export default function LeadsPage() {
  const { openCreate, pushToast, leadsVersion } = useUI();
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [profileFilter, setProfileFilter] = useState("All");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<LeadStage | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("lastActivity");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  // Fetch all leads once; KPIs and the kanban derive everything from the
  // in-memory copy. The API supports server-side filtering but we don't need
  // it at this size — see pages/applications.tsx for the same pattern.
  const { data, loading, error, refetch } = useApi<LeadListResponse>(
    "/api/leads?pageSize=200",
    [leadsVersion],
  );

  // Local optimistic overlay: any in-flight PATCH applies immediately on top
  // of the server snapshot so kanban drag-drop feels instant. The overlay is
  // cleared on the next refetch, which becomes the new source of truth.
  const [pending, setPending] = useState<Record<string, LeadPatch>>({});

  const leads = useMemo<Lead[]>(() => {
    const rows = data?.data ?? [];
    if (Object.keys(pending).length === 0) return rows;
    return rows.map((l) => (pending[l.id] ? { ...l, ...pending[l.id] } : l));
  }, [data, pending]);

  const toggleSort = useCallback((key: SortKey) => {
    setSortKey((prevKey) => {
      if (prevKey === key) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return prevKey;
      }
      setSortDir(key === "company" ? "asc" : "desc");
      return key;
    });
  }, []);

  const applyPatch = useCallback(
    (id: string, patch: LeadPatch) => {
      const optimistic: LeadPatch = {
        ...patch,
        lastActivity: new Date().toISOString(),
      };
      setPending((prev) => ({ ...prev, [id]: { ...prev[id], ...optimistic } }));
      api.leads
        .update(id, patch)
        .then(() => {
          // Re-pull from the server, then drop the optimistic overlay once the
          // refetch's response has replaced it.
          refetch().finally(() => {
            setPending((prev) => {
              if (!(id in prev)) return prev;
              const next = { ...prev };
              delete next[id];
              return next;
            });
          });
        })
        .catch((e: unknown) => {
          // Roll back the optimistic patch and surface the failure.
          setPending((prev) => {
            if (!(id in prev)) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
          });
          const msg = e instanceof Error ? e.message : "Update failed";
          pushToast({ title: "Update failed", body: msg, tone: "danger" });
        });
    },
    [refetch, pushToast],
  );

  const openLead = useCallback((id: string) => {
    setSelectedLeadId(id);
    setDrawerOpen(true);
  }, []);

  const handleDeleteLead = useCallback(
    async (lead: Lead) => {
      if (!window.confirm(`Delete lead "${lead.company} — ${lead.contactName}"?`)) {
        return;
      }
      try {
        await api.leads.delete(lead.id);
        pushToast({ title: "Lead deleted", tone: "info" });
        // refetch via the existing useApi exposed refetch
        refetch();
      } catch (err) {
        pushToast({
          title: "Delete failed",
          body: err instanceof Error ? err.message : "Unknown error",
          tone: "danger",
        });
      }
    },
    [refetch, pushToast],
  );

  const closeLead = useCallback(() => {
    setDrawerOpen(false);
    setTimeout(() => setSelectedLeadId(null), 220);
  }, []);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const filtered = useMemo(
    () =>
      profileFilter === "All"
        ? leads
        : leads.filter((l) => l.profileName === profileFilter),
    [leads, profileFilter]
  );

  const sortedList = useMemo(() => {
    const stageOrder = new Map<LeadStage, number>(
      STAGES.map((s, i) => [s, i])
    );
    const priorityOrder: Record<Lead["priority"], number> = {
      High: 0,
      Medium: 1,
      Low: 2,
    };
    const arr = [...filtered];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "company":
          cmp = a.company.localeCompare(b.company);
          break;
        case "stage":
          cmp = (stageOrder.get(a.stage) ?? 0) - (stageOrder.get(b.stage) ?? 0);
          break;
        case "priority":
          cmp = priorityOrder[a.priority] - priorityOrder[b.priority];
          break;
        case "value":
          cmp = a.estimatedValue - b.estimatedValue;
          break;
        case "followUp": {
          // Missing follow-ups sort last regardless of direction
          const aMs = a.nextFollowUp ? new Date(a.nextFollowUp).getTime() : null;
          const bMs = b.nextFollowUp ? new Date(b.nextFollowUp).getTime() : null;
          if (aMs === null && bMs === null) cmp = 0;
          else if (aMs === null) return 1;
          else if (bMs === null) return -1;
          else cmp = aMs - bMs;
          break;
        }
        case "lastActivity":
          cmp =
            new Date(a.lastActivity).getTime() -
            new Date(b.lastActivity).getTime();
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const byStage = useMemo(() => {
    const map: Record<LeadStage, Lead[]> = {
      "New Lead": [],
      "Contacted": [],
      "Screening": [],
      "Technical Interview": [],
      "Client Interview": [],
      "Final Round": [],
      "Offer": [],
      "Won": [],
      "Lost": [],
    };
    filtered.forEach((l) => map[l.stage].push(l));
    return map;
  }, [filtered]);

  // DnD handlers
  const handleDragStart = (e: DragEvent<HTMLDivElement>, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    e.dataTransfer.effectAllowed = "move";
    setDraggingId(id);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
    setDragOverStage(null);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, stage: LeadStage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stage) setDragOverStage(stage);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>, stage: LeadStage) => {
    // Only clear when leaving the column itself, not children
    if (e.currentTarget === e.target && dragOverStage === stage) {
      setDragOverStage(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, stage: LeadStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    setDraggingId(null);
    setDragOverStage(null);
    if (!id) return;
    const existing = leads.find((l) => l.id === id);
    if (!existing || existing.stage === stage) return;
    applyPatch(id, { stage });
    pushToast({
      title: "Moved",
      body: `${existing.company} → ${stage}`,
      tone: "success",
    });
  };

  // Stats
  const totalLeads = filtered.length;
  const newThisWeek = filtered.filter((l) => {
    return differenceInDays(new Date(), parseISO(l.lastActivity)) <= 7 && l.stage === "New Lead";
  }).length;
  const activeStages: LeadStage[] = [
    "Contacted",
    "Screening",
    "Technical Interview",
    "Client Interview",
    "Final Round",
    "Offer",
  ];
  const inActive = filtered.filter((l) => activeStages.includes(l.stage)).length;
  const pipelineValue = filtered
    .filter((l) => l.stage !== "Lost")
    .reduce((sum, l) => sum + l.estimatedValue, 0);
  const won = filtered.filter((l) => l.stage === "Won").length;
  const closed = filtered.filter((l) => l.stage === "Won" || l.stage === "Lost").length;
  const winRate = closed > 0 ? Math.round((won / closed) * 100) : 0;

  // Summary card data
  const priorityCounts = useMemo(() => {
    const c: Record<Lead["priority"], number> = { High: 0, Medium: 0, Low: 0 };
    filtered.forEach((l) => c[l.priority]++);
    return c;
  }, [filtered]);

  const byProfileCounts = useMemo(() => {
    const m: Record<string, number> = {};
    filtered.forEach((l) => {
      m[l.profileName] = (m[l.profileName] || 0) + 1;
    });
    return Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [filtered]);

  const agingLeads = useMemo(
    () =>
      filtered
        .filter(
          (l) =>
            differenceInDays(new Date(), parseISO(l.lastActivity)) > 5 &&
            l.stage !== "Won" &&
            l.stage !== "Lost"
        )
        .sort(
          (a, b) =>
            differenceInDays(new Date(), parseISO(a.lastActivity)) -
            differenceInDays(new Date(), parseISO(b.lastActivity))
        )
        .slice(0, 5),
    [filtered]
  );

  const actions = (
    <div className="flex items-center gap-2">
      <div className="inline-flex rounded-lg border border-ink-200 dark:border-white/10 p-0.5 bg-white dark:bg-white/5">
        <button
          onClick={() => setView("kanban")}
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-medium transition-all",
            view === "kanban"
              ? "bg-brand-700 text-white dark:bg-brand-600"
              : "text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
          )}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Kanban
        </button>
        <button
          onClick={() => setView("list")}
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-medium transition-all",
            view === "list"
              ? "bg-brand-700 text-white dark:bg-brand-600"
              : "text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
          )}
        >
          <ListIcon className="w-3.5 h-3.5" />
          List
        </button>
      </div>
      <Select value={profileFilter} onChange={(e) => setProfileFilter(e.target.value)}>
        {PROFILE_OPTIONS.map((p) => (
          <option key={p} value={p}>
            {p === "All" ? "All profiles" : p}
          </option>
        ))}
      </Select>
      <Button onClick={() => openCreate("lead")}>
        <Plus className="w-4 h-4" />
        Add Lead
      </Button>
    </div>
  );

  return (
    <MainLayout
      title="Leads CRM"
      subtitle="Drag leads through the pipeline from first contact to closed-won"
      actions={actions}
    >
      <div className="space-y-5">
        {error && (
          <Card>
            <CardBody className="p-3 text-xs text-rose-700 dark:text-rose-300">
              Failed to load leads: {error}
            </CardBody>
          </Card>
        )}
        {loading && leads.length === 0 && (
          <Card>
            <CardBody className="flex items-center gap-2 p-4 text-xs text-ink-500 dark:text-ink-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading leads…
            </CardBody>
          </Card>
        )}

        {/* Pipeline summary strip */}
        <Card>
          <CardBody className="p-5">
            <div className="flex flex-wrap items-center divide-x divide-ink-100 dark:divide-white/5">
              <PipelineStat
                icon={<Users className="w-4 h-4" />}
                label="Total leads"
                value={formatNumber(totalLeads)}
                sub="All stages"
              />
              <PipelineStat
                icon={<Sparkles className="w-4 h-4" />}
                label="New this week"
                value={formatNumber(newThisWeek)}
                sub="In 'New Lead'"
              />
              <PipelineStat
                icon={<Activity className="w-4 h-4" />}
                label="In active stages"
                value={formatNumber(inActive)}
                sub="Contacted → Offer"
              />
              <PipelineStat
                icon={<TrendingUp className="w-4 h-4" />}
                label="Pipeline value"
                value={`$${Math.round(pipelineValue / 1000)}k`}
                sub="Excl. Lost"
              />
              <PipelineStat
                icon={<Trophy className="w-4 h-4" />}
                label="Win rate"
                value={`${winRate}%`}
                sub={`${won} won / ${closed} closed`}
              />
            </div>
          </CardBody>
        </Card>

        {/* Kanban */}
        {view === "kanban" ? (
          <div className="-mx-6 px-6 overflow-x-auto pb-3">
            <div
              className="flex gap-4 min-w-max"
              onDragEnd={handleDragEnd}
            >
              {STAGES.map((stage) => {
                const stageLeads = byStage[stage];
                const stageValue = stageLeads.reduce(
                  (s, l) => s + l.estimatedValue,
                  0
                );
                const isDropTarget = dragOverStage === stage;
                return (
                  <div
                    key={stage}
                    onDragOver={(e) => handleDragOver(e, stage)}
                    onDragLeave={(e) => handleDragLeave(e, stage)}
                    onDrop={(e) => handleDrop(e, stage)}
                    className={cn(
                      "min-w-72 w-72 rounded-2xl p-3 flex flex-col gap-2.5 transition-colors",
                      "bg-ink-50/60 dark:bg-white/[0.02] border border-ink-100 dark:border-white/5",
                      isDropTarget &&
                        "bg-brand-50/60 dark:bg-brand-900/20 border-brand-300 dark:border-brand-700/50 ring-2 ring-brand-500/30"
                    )}
                  >
                    {/* Column header */}
                    <div className="flex items-center justify-between px-1 pb-2 border-b border-ink-100 dark:border-white/5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full shrink-0",
                            STAGE_DOT[stage]
                          )}
                        />
                        <span className="text-xs font-semibold uppercase tracking-wide text-ink-700 dark:text-ink-200 truncate">
                          {stage}
                        </span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-ink-200 text-ink-700 dark:bg-white/10 dark:text-ink-200 shrink-0">
                          {stageLeads.length}
                        </span>
                      </div>
                      <button
                        className="p-1 rounded-md hover:bg-ink-100 dark:hover:bg-white/10 text-ink-500 hover:text-ink-700 dark:text-ink-400 dark:hover:text-ink-200 transition-colors"
                        aria-label="Add lead"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Column value */}
                    <div className="text-[10px] font-medium text-ink-500 dark:text-ink-400 px-1">
                      ${Math.round(stageValue / 1000)}k pipeline
                    </div>

                    {/* Cards */}
                    <div className="flex-1 flex flex-col gap-2 min-h-[60px]">
                      {stageLeads.length === 0 ? (
                        <div
                          className={cn(
                            "flex-1 min-h-[60px] flex items-center justify-center text-[11px] text-ink-400 dark:text-ink-500 rounded-lg border border-dashed",
                            isDropTarget
                              ? "border-brand-400 text-brand-600 dark:text-brand-300"
                              : "border-ink-200 dark:border-white/10"
                          )}
                        >
                          {isDropTarget ? "Drop here" : "No leads"}
                        </div>
                      ) : (
                        stageLeads.map((lead) => (
                          <LeadCard
                            key={lead.id}
                            lead={lead}
                            onDragStart={handleDragStart}
                            isDragging={draggingId === lead.id}
                            onOpen={openLead}
                            onDelete={handleDeleteLead}
                          />
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <Card>
            <CardBody className="p-0">
              {sortedList.length === 0 ? (
                <div className="p-8 text-center text-sm text-ink-500 dark:text-ink-400">
                  No leads match the current filter.
                </div>
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <SortableTH
                        label="Company"
                        column="company"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={toggleSort}
                      />
                      <TH>Contact</TH>
                      <TH>Profile</TH>
                      <SortableTH
                        label="Stage"
                        column="stage"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={toggleSort}
                      />
                      <SortableTH
                        label="Priority"
                        column="priority"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={toggleSort}
                      />
                      <SortableTH
                        label="Value"
                        column="value"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={toggleSort}
                        align="right"
                      />
                      <SortableTH
                        label="Follow-up"
                        column="followUp"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={toggleSort}
                      />
                      <SortableTH
                        label="Last activity"
                        column="lastActivity"
                        sortKey={sortKey}
                        sortDir={sortDir}
                        onSort={toggleSort}
                      />
                    </TR>
                  </THead>
                  <tbody>
                    {sortedList.map((lead) => {
                      const followDays = lead.nextFollowUp
                        ? differenceInDays(
                            parseISO(lead.nextFollowUp),
                            new Date()
                          )
                        : null;
                      return (
                        <TR
                          key={lead.id}
                          onClick={() => openLead(lead.id)}
                          className="cursor-pointer"
                        >
                          <TD>
                            <div className="font-medium text-ink-900 dark:text-ink-100">
                              {lead.company}
                            </div>
                            {lead.tags.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {lead.tags.slice(0, 2).map((t) => (
                                  <Badge
                                    key={t}
                                    tone="brand"
                                    className="text-[10px] px-1.5 py-0"
                                  >
                                    {t}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </TD>
                          <TD>
                            <div className="text-xs font-medium text-ink-800 dark:text-ink-200">
                              {lead.contactName}
                            </div>
                            <a
                              href={`mailto:${lead.contactEmail}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 text-[11px] text-brand-700 dark:text-brand-300 hover:underline"
                            >
                              <Mail className="w-3 h-3" />
                              <span className="truncate max-w-[180px]">
                                {lead.contactEmail}
                              </span>
                            </a>
                          </TD>
                          <TD>
                            <div className="flex items-center gap-2">
                              <Avatar name={lead.profileName} size={20} />
                              <span className="text-xs text-ink-800 dark:text-ink-200 truncate max-w-[140px]">
                                {lead.profileName}
                              </span>
                            </div>
                          </TD>
                          <TD onClick={(e) => e.stopPropagation()}>
                            <Select
                              value={lead.stage}
                              onChange={(e) => {
                                const next = e.target.value as LeadStage;
                                if (next === lead.stage) return;
                                applyPatch(lead.id, { stage: next });
                                pushToast({
                                  title: "Stage updated",
                                  body: `${lead.company} → ${next}`,
                                  tone: "success",
                                });
                              }}
                              className="text-xs"
                            >
                              {STAGES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </Select>
                          </TD>
                          <TD>
                            <Badge
                              tone={PRIORITY_TONE[lead.priority]}
                              className="text-[10px]"
                            >
                              {lead.priority}
                            </Badge>
                          </TD>
                          <TD className="text-right">
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400 text-xs">
                              ${Math.round(lead.estimatedValue / 1000)}k
                            </span>
                          </TD>
                          <TD>
                            {followDays === null ? (
                              <span className="text-[11px] text-ink-400 dark:text-ink-500">
                                —
                              </span>
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 text-[11px] font-medium",
                                  followDays <= 0
                                    ? "text-rose-600 dark:text-rose-400"
                                    : followDays <= 1
                                    ? "text-amber-600 dark:text-amber-400"
                                    : "text-ink-600 dark:text-ink-300"
                                )}
                              >
                                <Clock className="w-3 h-3" />
                                {followDays <= 0
                                  ? "Overdue"
                                  : `${followDays}d`}
                              </span>
                            )}
                          </TD>
                          <TD className="text-[11px] text-ink-500 dark:text-ink-400 whitespace-nowrap">
                            {relativeTime(lead.lastActivity)}
                          </TD>
                        </TR>
                      );
                    })}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        )}

        {/* Pipeline summary cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* By priority */}
          <Card>
            <CardHeader>
              <CardTitle>By priority</CardTitle>
              <CardSub>Distribution across active leads</CardSub>
            </CardHeader>
            <CardBody className="space-y-3">
              {(["High", "Medium", "Low"] as const).map((p) => {
                const count = priorityCounts[p];
                const pct = totalLeads > 0 ? (count / totalLeads) * 100 : 0;
                const tone =
                  p === "High"
                    ? "bg-rose-500"
                    : p === "Medium"
                    ? "bg-amber-500"
                    : "bg-ink-400";
                return (
                  <div key={p}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-ink-700 dark:text-ink-200">
                        {p}
                      </span>
                      <span className="text-xs font-semibold text-ink-900 dark:text-ink-100">
                        {count}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-ink-100 dark:bg-white/10 overflow-hidden">
                      <div
                        className={cn("h-full rounded-full transition-all", tone)}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardBody>
          </Card>

          {/* By profile */}
          <Card>
            <CardHeader>
              <CardTitle>By profile</CardTitle>
              <CardSub>Top profiles by lead count</CardSub>
            </CardHeader>
            <CardBody className="space-y-2.5">
              {byProfileCounts.length === 0 ? (
                <div className="text-xs text-ink-500 dark:text-ink-400">
                  No leads in current filter.
                </div>
              ) : (
                byProfileCounts.map(([name, count]) => (
                  <div key={name} className="flex items-center gap-3">
                    <Avatar name={name} size={28} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                        {name}
                      </div>
                      <div className="text-[11px] text-ink-500 dark:text-ink-400">
                        {count} {count === 1 ? "lead" : "leads"}
                      </div>
                    </div>
                    <Badge tone="brand">{count}</Badge>
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          {/* Aging */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <CardTitle>Aging leads</CardTitle>
              </div>
              <CardSub>No activity in 5+ days</CardSub>
            </CardHeader>
            <CardBody className="space-y-2">
              {agingLeads.length === 0 ? (
                <div className="text-xs text-ink-500 dark:text-ink-400">
                  All leads have recent activity.
                </div>
              ) : (
                agingLeads.map((lead) => {
                  const days = differenceInDays(
                    new Date(),
                    parseISO(lead.lastActivity)
                  );
                  return (
                    <div
                      key={lead.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-ink-50 dark:hover:bg-white/5 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                          {lead.company}
                        </div>
                        <div className="text-[11px] text-ink-500 dark:text-ink-400 truncate">
                          {lead.stage} · {lead.contactName}
                        </div>
                      </div>
                      <Badge tone="warn" className="shrink-0">
                        {days}d
                      </Badge>
                    </div>
                  );
                })
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <LeadDrawer
        lead={selectedLead}
        open={drawerOpen}
        onClose={closeLead}
        onSave={(patch) => {
          if (!selectedLead) return;
          applyPatch(selectedLead.id, patch);
          pushToast({
            title: "Lead updated",
            body: selectedLead.company,
            tone: "success",
          });
        }}
      />
    </MainLayout>
  );
}
