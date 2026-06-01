import { useMemo, useState } from "react";
import Head from "next/head";
import {
  Plus,
  Search,
  Link2,
  Mail,
  Trash2,
  Globe,
  Clock,
  DollarSign,
  Briefcase,
  Users,
  Award,
  TrendingUp,
} from "lucide-react";
import { api } from "@/lib/api";
import { MainLayout } from "@/components/layout/MainLayout";
import {
  Card,
  CardBody,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Progress } from "@/components/ui/Progress";
import type { Profile } from "@/lib/types";
import { formatNumber } from "@/lib/utils";
import { useApi } from "@/lib/api";
import { useUI } from "@/components/ui-context/UIProvider";

function availabilityTone(
  a: Profile["availability"]
): "success" | "warn" | "danger" {
  if (a === "Available") return "success";
  if (a === "Limited") return "warn";
  return "danger";
}

function ProfileCard({
  profile,
  onOpen,
  onDelete,
}: {
  profile: Profile;
  onOpen: (id: string) => void;
  onDelete: (profile: Profile) => void;
}) {
  const isActive = profile.status === "Active";
  const visibleSkills = profile.skills.slice(0, 4);
  const extraSkills = profile.skills.length - visibleSkills.length;

  return (
    <Card
      onClick={() => onOpen(profile.id)}
      className="relative overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)] flex flex-col cursor-pointer"
    >
      {/* Accent strip */}
      <div className="h-1.5 w-full brand-gradient" />
      <div className="brand-gradient-soft absolute inset-x-0 top-1.5 h-20 pointer-events-none" />

      <CardBody className="relative space-y-4 flex-1 flex flex-col">
        {/* Header */}
        <div className="flex items-start gap-3">
          <Avatar name={profile.name} size={56} ring />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-ink-900 dark:text-ink-100 truncate">
                  {profile.name}
                </h3>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <Badge tone="brand" className="gap-1">
                    <Globe className="w-3 h-3" />
                    {profile.nationality}
                  </Badge>
                  <Badge tone={isActive ? "success" : "neutral"} dot>
                    {profile.status}
                  </Badge>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(profile);
                }}
                className="p-1.5 rounded-md text-ink-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 dark:hover:text-rose-300 transition-colors shrink-0"
                aria-label="Delete profile"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-1 text-xs text-ink-500 dark:text-ink-400">
              {profile.experienceYears} yrs experience
            </div>
          </div>
        </div>

        {/* Contact */}
        <div className="space-y-1.5">
          <a
            href={`mailto:${profile.email}`}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 text-xs text-ink-600 dark:text-ink-300 hover:text-brand-700 dark:hover:text-brand-300 transition-colors truncate"
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{profile.email}</span>
          </a>
          <a
            href={profile.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 text-xs text-ink-600 dark:text-ink-300 hover:text-brand-700 dark:hover:text-brand-300 transition-colors truncate"
          >
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {profile.linkedinUrl.replace("https://", "")}
            </span>
          </a>
        </div>

        {/* Skills */}
        <div className="flex flex-wrap gap-1.5">
          {visibleSkills.map((s) => (
            <Badge key={s} tone="neutral" className="text-[11px]">
              {s}
            </Badge>
          ))}
          {extraSkills > 0 && (
            <Badge tone="brand" className="text-[11px]">
              +{extraSkills} more
            </Badge>
          )}
        </div>

        {/* Mini stats */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] px-2.5 py-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-ink-500 dark:text-ink-400 font-medium">
              Apps
            </div>
            <div className="mt-0.5 text-base font-bold text-ink-900 dark:text-ink-100">
              {formatNumber(profile.totalApplications)}
            </div>
          </div>
          <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] px-2.5 py-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-ink-500 dark:text-ink-400 font-medium">
              Leads
            </div>
            <div className="mt-0.5 text-base font-bold text-ink-900 dark:text-ink-100">
              {profile.totalLeads}
            </div>
          </div>
          <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] px-2.5 py-2 text-center">
            <div className="text-[10px] uppercase tracking-wider text-ink-500 dark:text-ink-400 font-medium">
              Interviews
            </div>
            <div className="mt-0.5 text-base font-bold text-ink-900 dark:text-ink-100">
              {profile.totalInterviews}
            </div>
          </div>
        </div>

        {/* Response rate */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-ink-500 dark:text-ink-400 font-medium">
              Response rate
            </span>
            <span className="font-semibold text-ink-900 dark:text-ink-100">
              {profile.responseRate}%
            </span>
          </div>
          <Progress
            value={profile.responseRate * 4}
            tone={
              profile.responseRate >= 20
                ? "success"
                : profile.responseRate >= 15
                ? "brand"
                : "warn"
            }
          />
        </div>

        {/* Footer meta row */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-ink-100 dark:border-white/5 text-xs text-ink-600 dark:text-ink-300">
          <span className="inline-flex items-center gap-1">
            <DollarSign className="w-3.5 h-3.5 text-ink-400" />
            <span className="font-semibold text-ink-900 dark:text-ink-100">
              ${profile.hourlyRate}
            </span>
            /hr
          </span>
          <span
            className="inline-flex items-center gap-1 truncate"
            title={profile.timezone}
          >
            <Clock className="w-3.5 h-3.5 text-ink-400" />
            <span className="truncate">{profile.timezone.split("/")[1]?.replace("_", " ")}</span>
          </span>
          <Badge tone={availabilityTone(profile.availability)} dot>
            {profile.availability}
          </Badge>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-2 mt-auto">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={(e) => {
              e.stopPropagation();
              onOpen(profile.id);
            }}
          >
            View Details
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Delete profile"
            className="h-8 w-8 hover:text-rose-600 hover:border-rose-300 dark:hover:text-rose-300 dark:hover:border-rose-700"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(profile);
            }}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </CardBody>
    </Card>
  );
}

interface ProfileListResponse {
  data: Profile[];
  count: number;
}

export default function ProfilesPage() {
  const { openDrawer, openCreate, profilesVersion, bumpProfiles, pushToast } = useUI();

  const handleDeleteProfile = async (profile: Profile) => {
    if (
      !window.confirm(
        `Delete profile "${profile.name}"? This will fail if they still have applications, leads, or interviews.`,
      )
    ) {
      return;
    }
    try {
      await api.profiles.delete(profile.id);
      pushToast({ title: "Profile deleted", tone: "info" });
      bumpProfiles();
    } catch (err) {
      pushToast({
        title: "Delete failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    }
  };
  const [search, setSearch] = useState("");

  const { data, loading, error } = useApi<ProfileListResponse>(
    "/api/profiles?pageSize=200",
    [profilesVersion],
  );
  const profiles = useMemo<Profile[]>(() => data?.data ?? [], [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q))
    );
  }, [profiles, search]);

  const totalProfiles = profiles.length;
  const activeCount = profiles.filter((p) => p.status === "Active").length;
  const avgResponseRate =
    profiles.length > 0
      ? Math.round(profiles.reduce((acc, p) => acc + p.responseRate, 0) / profiles.length)
      : 0;
  const topPerformer = [...profiles].sort(
    (a, b) => b.totalApplications - a.totalApplications
  )[0];

  return (
    <>
      <Head>
        <title>Profiles · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Profiles"
        subtitle="Professional personas used by the BD team for outreach and applications"
        actions={
          <div className="flex items-center gap-2">
            <div className="w-56 hidden sm:block">
              <Input
                placeholder="Search profiles..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search className="w-4 h-4" />}
              />
            </div>
            <Button size="sm" onClick={() => openCreate("profile")}>
              <Plus className="w-3.5 h-3.5" />
              Add Profile
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Mobile search */}
          <div className="sm:hidden">
            <Input
              placeholder="Search profiles..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4" />}
            />
          </div>

          {/* Summary strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total profiles"
              value={totalProfiles}
              icon={Briefcase}
              accent="brand"
              sub="Across all regions"
            />
            <StatCard
              label="Active"
              value={activeCount}
              icon={Users}
              accent="success"
              sub={`${totalProfiles - activeCount} inactive`}
            />
            <StatCard
              label="Avg response rate"
              value={`${avgResponseRate}%`}
              icon={TrendingUp}
              accent="info"
              sub="Pooled across profiles"
            />
            <StatCard
              label="Top performer"
              value={topPerformer ? topPerformer.name.split(" ")[0] : "—"}
              icon={Award}
              accent="warn"
              sub={topPerformer ? `${topPerformer.totalApplications} applications` : "No data"}
            />
          </div>

          {/* Profile grid */}
          {error ? (
            <Card>
              <CardBody className="py-16 text-center text-sm text-rose-600 dark:text-rose-300">
                Failed to load profiles: {error}
              </CardBody>
            </Card>
          ) : loading && profiles.length === 0 ? (
            <Card>
              <CardBody className="py-16 text-center text-sm text-ink-500 dark:text-ink-400">
                Loading profiles…
              </CardBody>
            </Card>
          ) : filtered.length === 0 ? (
            <Card>
              <CardBody className="py-16 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-ink-100 dark:bg-white/5 mb-3">
                  <Search className="w-5 h-5 text-ink-500 dark:text-ink-400" />
                </div>
                <h3 className="text-sm font-semibold text-ink-900 dark:text-ink-100">
                  No profiles match &quot;{search}&quot;
                </h3>
                <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                  Try a different search term or clear the filter.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearch("")}
                  className="mt-4"
                >
                  Clear search
                </Button>
              </CardBody>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map((p) => (
                <ProfileCard
                  key={p.id}
                  profile={p}
                  onOpen={(id) => openDrawer("profile", id)}
                  onDelete={handleDeleteProfile}
                />
              ))}
            </div>
          )}
        </div>
      </MainLayout>
    </>
  );
}
