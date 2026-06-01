import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  ExternalLink,
  Trash2,
  Briefcase,
  TrendingUp,
  CalendarCheck,
  Trophy,
  Inbox,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { api } from "@/lib/api";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Input, Select } from "@/components/ui/Input";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { STATUS_TONES } from "@/lib/mock";
import { Application, ApplicationStatus } from "@/lib/types";
import { cn, relativeTime, formatNumber } from "@/lib/utils";
import { useApi } from "@/lib/api";
import { useUI } from "@/components/ui-context/UIProvider";

const PROFILE_OPTIONS = ["All", "Freddie Carter", "Adnan Mirza", "Sam Whitaker", "Jason Park", "Lena Voss", "Noor Hassan"];
const STATUS_OPTIONS: (ApplicationStatus | "All")[] = [
  "All",
  "Applied",
  "Viewed",
  "Recruiter Responded",
  "Screening Scheduled",
  "Interview Scheduled",
  "Rejected",
  "Offer Received",
  "Closed",
  "Ghosted",
];
const WORK_MODE_OPTIONS = ["All", "Remote", "Hybrid", "Onsite"];
const PORTAL_OPTIONS = [
  "All",
  "LinkedIn",
  "Indeed",
  "RemoteOK",
  "Wellfound",
  "Upwork",
  "Dice",
  "FlexJobs",
  "WeWorkRemotely",
];

const PAGE_SIZE = 20;

function StatCard({
  icon,
  label,
  value,
  trend,
  tone = "brand",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  trend?: string;
  tone?: "brand" | "success" | "warn" | "info";
}) {
  const toneBg: Record<string, string> = {
    brand: "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300",
    success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
    warn: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
    info: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  };
  return (
    <Card>
      <CardBody className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-ink-500 dark:text-ink-400 uppercase tracking-wide">
            {label}
          </div>
          <div className="mt-1.5 text-2xl font-semibold text-ink-900 dark:text-ink-100">
            {value}
          </div>
          {trend && (
            <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
              {trend}
            </div>
          )}
        </div>
        <div className={cn("p-2 rounded-lg shrink-0", toneBg[tone])}>{icon}</div>
      </CardBody>
    </Card>
  );
}

interface AppListResponse {
  data: Application[];
  count: number;
  page?: number;
  pageSize?: number;
}

export default function ApplicationsPage() {
  const { openDrawer, openCreate, applicationsVersion, bumpApplications, pushToast } = useUI();

  const handleDelete = async (
    e: React.MouseEvent,
    app: { id: string; company: string; jobTitle: string },
  ) => {
    e.stopPropagation();
    if (!window.confirm(`Delete the application to ${app.company} (${app.jobTitle})?`)) {
      return;
    }
    try {
      await api.applications.delete(app.id);
      pushToast({ title: "Application deleted", tone: "info" });
      bumpApplications();
    } catch (err) {
      pushToast({
        title: "Delete failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    }
  };
  const [search, setSearch] = useState("");
  const [profile, setProfile] = useState("All");
  const [status, setStatus] = useState<ApplicationStatus | "All">("All");
  const [workMode, setWorkMode] = useState("All");
  const [portal, setPortal] = useState("All");
  const [page, setPage] = useState(1);

  // Fetch all applications once and filter/paginate client-side. The API
  // supports server-side filtering, but KPI cards need the unfiltered set —
  // so we keep one in-memory copy and re-derive everything from it.
  const { data, loading, error } = useApi<AppListResponse>(
    "/api/applications?pageSize=100",
    [applicationsVersion],
  );
  const allApps = useMemo<Application[]>(() => data?.data ?? [], [data]);

  const clearFilters = () => {
    setSearch("");
    setProfile("All");
    setStatus("All");
    setWorkMode("All");
    setPortal("All");
    setPage(1);
  };

  const filtered = useMemo<Application[]>(() => {
    const q = search.trim().toLowerCase();
    return allApps.filter((a) => {
      if (q && !a.company.toLowerCase().includes(q) && !a.jobTitle.toLowerCase().includes(q)) {
        return false;
      }
      if (profile !== "All" && a.profileName !== profile) return false;
      if (status !== "All" && a.status !== status) return false;
      if (workMode !== "All" && a.workMode !== workMode) return false;
      if (portal !== "All" && a.portal !== portal) return false;
      return true;
    });
  }, [allApps, search, profile, status, workMode, portal]);

  // Reset to page 1 when filters change result length
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  // KPIs (based on full allApps, not filtered, except total this month)
  const now = new Date();
  const thisMonth = allApps.filter((a) => {
    const d = new Date(a.appliedAt);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const interviews = allApps.filter(
    (a) => a.status === "Interview Scheduled" || a.status === "Screening Scheduled"
  ).length;
  const offers = allApps.filter((a) => a.status === "Offer Received").length;
  const responded = allApps.filter(
    (a) =>
      a.status === "Recruiter Responded" ||
      a.status === "Screening Scheduled" ||
      a.status === "Interview Scheduled" ||
      a.status === "Offer Received"
  ).length;
  const responseRate =
    allApps.length > 0 ? Math.round((responded / allApps.length) * 100) : 0;

  // Status counts on current filtered list
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    (Object.keys(STATUS_TONES) as ApplicationStatus[]).forEach((s) => {
      counts[s] = 0;
    });
    filtered.forEach((a) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });
    return counts;
  }, [filtered]);

  const actions = (
    <div className="flex items-center gap-2">
      <Select value={portal} onChange={(e) => setPortal(e.target.value)}>
        {PORTAL_OPTIONS.map((p) => (
          <option key={p} value={p}>
            {p === "All" ? "All portals" : p}
          </option>
        ))}
      </Select>
      <Select
        value={status}
        onChange={(e) => setStatus(e.target.value as ApplicationStatus | "All")}
      >
        {STATUS_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {s === "All" ? "All statuses" : s}
          </option>
        ))}
      </Select>
      <Button onClick={() => openCreate("application")}>
        <Plus className="w-4 h-4" />
        Log Application
      </Button>
    </div>
  );

  return (
    <MainLayout
      title="Applications"
      subtitle="Track every job application across all profiles and portals"
      actions={actions}
    >
      <div className="space-y-5">
        {/* Filter strip */}
        <Card>
          <CardBody className="p-4 flex flex-wrap items-center gap-3">
            <div className="grow min-w-[220px]">
              <Input
                icon={<Search className="w-4 h-4" />}
                placeholder="Search company or job title..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select
              value={profile}
              onChange={(e) => {
                setProfile(e.target.value);
                setPage(1);
              }}
            >
              {PROFILE_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p === "All" ? "All profiles" : p}
                </option>
              ))}
            </Select>
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as ApplicationStatus | "All");
                setPage(1);
              }}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s === "All" ? "All statuses" : s}
                </option>
              ))}
            </Select>
            <Select
              value={workMode}
              onChange={(e) => {
                setWorkMode(e.target.value);
                setPage(1);
              }}
            >
              {WORK_MODE_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w === "All" ? "All modes" : w}
                </option>
              ))}
            </Select>
            <Select
              value={portal}
              onChange={(e) => {
                setPortal(e.target.value);
                setPage(1);
              }}
            >
              {PORTAL_OPTIONS.map((p) => (
                <option key={p} value={p}>
                  {p === "All" ? "All portals" : p}
                </option>
              ))}
            </Select>
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          </CardBody>
        </Card>

        {/* KPI strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={<Briefcase className="w-5 h-5" />}
            label="Total this month"
            value={formatNumber(thisMonth)}
            trend="+12% vs last month"
            tone="brand"
          />
          <StatCard
            icon={<TrendingUp className="w-5 h-5" />}
            label="Response rate"
            value={`${responseRate}%`}
            trend="+3.2pts"
            tone="info"
          />
          <StatCard
            icon={<CalendarCheck className="w-5 h-5" />}
            label="Interviews scheduled"
            value={formatNumber(interviews)}
            trend="+4 this week"
            tone="warn"
          />
          <StatCard
            icon={<Trophy className="w-5 h-5" />}
            label="Offers"
            value={formatNumber(offers)}
            trend="2 pending review"
            tone="success"
          />
        </div>

        {/* Status legend chips */}
        <div className="-mx-1 px-1 overflow-x-auto">
          <div className="flex items-center gap-2 pb-1">
            <button
              onClick={() => {
                setStatus("All");
                setPage(1);
              }}
              className={cn(
                "inline-flex items-center gap-2 px-3 h-8 rounded-full text-xs font-medium whitespace-nowrap transition-all border",
                status === "All"
                  ? "bg-brand-700 text-white border-brand-700 dark:bg-brand-600 dark:border-brand-600"
                  : "bg-white text-ink-700 border-ink-200 hover:bg-ink-50 dark:bg-white/5 dark:text-ink-200 dark:border-white/10 dark:hover:bg-white/10"
              )}
            >
              All
              <span className="px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10 text-[10px]">
                {filtered.length}
              </span>
            </button>
            {(Object.keys(STATUS_TONES) as ApplicationStatus[]).map((s) => {
              const active = status === s;
              return (
                <button
                  key={s}
                  onClick={() => {
                    setStatus(active ? "All" : s);
                    setPage(1);
                  }}
                  className={cn(
                    "shrink-0 transition-all",
                    active && "ring-2 ring-brand-500/50 rounded-full"
                  )}
                >
                  <Badge tone={STATUS_TONES[s]} dot className="h-8 px-3 cursor-pointer">
                    {s}
                    <span className="ml-1 opacity-70">{statusCounts[s] || 0}</span>
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table */}
        <Card className="overflow-hidden">
          {error ? (
            <div className="p-12 text-center text-sm text-rose-600 dark:text-rose-300">
              Failed to load applications: {error}
            </div>
          ) : loading && allApps.length === 0 ? (
            <div className="p-12 text-center text-sm text-ink-500 dark:text-ink-400">
              Loading applications…
            </div>
          ) : pageItems.length === 0 ? (
            <div className="p-12 flex flex-col items-center justify-center text-center gap-3">
              <div className="p-3 rounded-full bg-ink-100 dark:bg-white/5 text-ink-500">
                <Inbox className="w-6 h-6" />
              </div>
              <div>
                <div className="font-semibold text-ink-900 dark:text-ink-100">
                  {allApps.length === 0
                    ? "No applications yet"
                    : "No applications match your filters"}
                </div>
                <div className="text-sm text-ink-500 dark:text-ink-400 mt-1">
                  {allApps.length === 0
                    ? "Log your first application to get started."
                    : "Try adjusting filters or clear them to see all applications."}
                </div>
              </div>
              {allApps.length === 0 ? (
                <Button onClick={() => openCreate("application")} size="sm">
                  <Plus className="w-4 h-4" />
                  Log Application
                </Button>
              ) : (
                <button
                  onClick={clearFilters}
                  className="text-sm font-medium text-brand-700 dark:text-brand-300 hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <Table>
              <THead>
                <TR className="hover:bg-transparent dark:hover:bg-transparent">
                  <TH className="w-10">
                    <input
                      type="checkbox"
                      className="rounded border-ink-300 dark:border-white/20"
                    />
                  </TH>
                  <TH>Company / Role</TH>
                  <TH>Profile</TH>
                  <TH>Portal</TH>
                  <TH>Applied by</TH>
                  <TH>Date</TH>
                  <TH>Salary</TH>
                  <TH>Tech stack</TH>
                  <TH>Status</TH>
                  <TH className="w-20 text-right">Actions</TH>
                </TR>
              </THead>
              <tbody>
                {pageItems.map((a) => (
                  <TR
                    key={a.id}
                    onClick={() => openDrawer("application", a.id)}
                    className="cursor-pointer hover:bg-brand-50/40 dark:hover:bg-brand-900/15"
                  >
                    <TD onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        className="rounded border-ink-300 dark:border-white/20"
                      />
                    </TD>
                    <TD>
                      <div className="font-semibold text-ink-900 dark:text-ink-100">
                        {a.company}
                      </div>
                      <div className="text-xs text-ink-500 dark:text-ink-400 mt-0.5">
                        {a.jobTitle} · {a.location}
                      </div>
                    </TD>
                    <TD>
                      <div className="flex items-center gap-2">
                        <Avatar name={a.profileName} size={24} />
                        <span className="text-sm text-ink-700 dark:text-ink-200">
                          {a.profileName.split(" ")[0]}
                        </span>
                      </div>
                    </TD>
                    <TD>
                      <Badge tone="neutral">{a.portal}</Badge>
                    </TD>
                    <TD>
                      <span className="text-sm text-ink-600 dark:text-ink-300">
                        {a.appliedBy}
                      </span>
                    </TD>
                    <TD>
                      <span className="text-sm text-ink-600 dark:text-ink-300 whitespace-nowrap">
                        {relativeTime(a.appliedAt)}
                      </span>
                    </TD>
                    <TD>
                      <span className="text-sm font-medium text-ink-700 dark:text-ink-200 whitespace-nowrap">
                        {a.salary}
                      </span>
                    </TD>
                    <TD>
                      <div className="flex items-center gap-1 flex-wrap max-w-[180px]">
                        {a.techStack.slice(0, 3).map((t) => (
                          <Badge key={t} tone="neutral" className="text-[10px] px-1.5 py-0">
                            {t}
                          </Badge>
                        ))}
                        {a.techStack.length > 3 && (
                          <span className="text-[10px] text-ink-500 dark:text-ink-400 font-medium">
                            +{a.techStack.length - 3}
                          </span>
                        )}
                      </div>
                    </TD>
                    <TD>
                      <Badge tone={STATUS_TONES[a.status]} dot>
                        {a.status}
                      </Badge>
                    </TD>
                    <TD onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <a
                          href={a.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded-md hover:bg-ink-100 dark:hover:bg-white/10 text-ink-500 hover:text-ink-700 dark:text-ink-400 dark:hover:text-ink-200 transition-colors"
                          aria-label="Open job link"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          onClick={(e) => handleDelete(e, a)}
                          className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-900/30 text-ink-500 hover:text-rose-600 dark:text-ink-400 dark:hover:text-rose-300 transition-colors"
                          aria-label="Delete application"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
          )}

          {/* Pagination */}
          {pageItems.length > 0 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-ink-100 dark:border-white/5">
              <div className="text-xs text-ink-500 dark:text-ink-400">
                Showing{" "}
                <span className="font-semibold text-ink-700 dark:text-ink-200">
                  {start + 1}-{Math.min(start + PAGE_SIZE, filtered.length)}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-ink-700 dark:text-ink-200">
                  {filtered.length}
                </span>{" "}
                applications
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </Button>
                <span className="text-xs text-ink-500 dark:text-ink-400 px-2">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </MainLayout>
  );
}
