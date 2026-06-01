import { useEffect, useMemo, useState } from "react";
import {
  Mail,
  Phone,
  Link2,
  Globe,
  Clock,
  DollarSign,
  ExternalLink,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import type { Application, Lead, Profile } from "@/lib/types";
import { STATUS_TONES, STAGE_TONES } from "@/lib/mock";
import { useApi } from "@/lib/api";
import { cn, relativeTime, formatNumber } from "@/lib/utils";

type ProfilePatch = Partial<
  Pick<Profile, "availability" | "status" | "hourlyRate" | "notes">
>;

export function ProfileDrawer({
  profile,
  open,
  onClose,
  onSave,
}: {
  profile: Profile | null;
  open: boolean;
  onClose: () => void;
  onSave?: (patch: ProfilePatch) => void;
}) {
  const [availabilityDraft, setAvailabilityDraft] = useState<
    Profile["availability"] | null
  >(null);
  const [statusDraft, setStatusDraft] = useState<Profile["status"] | null>(null);
  const [rateDraft, setRateDraft] = useState<number | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);

  useEffect(() => {
    setAvailabilityDraft(null);
    setStatusDraft(null);
    setRateDraft(null);
    setNotesDraft(null);
  }, [profile?.id]);

  // Fetch recent activity from the API instead of mock arrays so it reflects
  // what's actually in the DB (and updates when the user navigates between
  // profiles). Skips the request when the drawer is closed or no profile.
  const appsUrl =
    profile && open
      ? `/api/applications?profileId=${encodeURIComponent(profile.id)}&pageSize=5`
      : null;
  const { data: appsData } = useApi<{ data: Application[] }>(appsUrl);
  const recentApps = appsData?.data ?? [];

  const leadsUrl =
    profile && open
      ? `/api/leads?profileId=${encodeURIComponent(profile.id)}&pageSize=5`
      : null;
  const { data: leadsData } = useApi<{ data: Lead[] }>(leadsUrl);
  const recentLeads = leadsData?.data ?? [];

  const currentAvailability = (availabilityDraft ??
    profile?.availability ??
    "Available") as Profile["availability"];
  const currentStatus = (statusDraft ?? profile?.status ?? "Active") as Profile["status"];
  const currentRate = rateDraft ?? profile?.hourlyRate ?? 0;
  const currentNotes = notesDraft ?? profile?.notes ?? "";

  const dirty = useMemo(() => {
    if (!profile) return false;
    return (
      currentAvailability !== profile.availability ||
      currentStatus !== profile.status ||
      currentRate !== profile.hourlyRate ||
      currentNotes !== (profile.notes ?? "")
    );
  }, [profile, currentAvailability, currentStatus, currentRate, currentNotes]);

  if (!profile) return <Drawer open={open} onClose={onClose} title="Profile" />;

  const handleSave = () => {
    if (!onSave || !dirty) return;
    const patch: ProfilePatch = {};
    if (currentAvailability !== profile.availability) patch.availability = currentAvailability;
    if (currentStatus !== profile.status) patch.status = currentStatus;
    if (currentRate !== profile.hourlyRate) patch.hourlyRate = currentRate;
    if (currentNotes !== (profile.notes ?? "")) patch.notes = currentNotes;
    onSave(patch);
    onClose();
  };

  const metrics: { label: string; value: string }[] = [
    { label: "Apps", value: formatNumber(profile.totalApplications) },
    { label: "Leads", value: formatNumber(profile.totalLeads) },
    { label: "Interviews", value: formatNumber(profile.totalInterviews) },
    { label: "Response rate", value: `${profile.responseRate}%` },
    { label: "Conversion", value: `${profile.conversionRate}%` },
    { label: "Hourly rate", value: `$${currentRate}/hr` },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={profile.name}
      subtitle={`${profile.nationality} · ${profile.experienceYears} yrs experience`}
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!dirty}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Avatar name={profile.name} size={64} ring />
          <div className="flex-1 min-w-0">
            <div className="text-base font-bold text-ink-900 dark:text-ink-100 truncate">
              {profile.name}
            </div>
            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
              <Badge tone="brand" className="gap-1">
                <Globe className="w-3 h-3" /> {profile.nationality}
              </Badge>
              <Badge tone={currentStatus === "Active" ? "success" : "neutral"} dot>
                {currentStatus}
              </Badge>
              <Badge
                tone={
                  currentAvailability === "Available"
                    ? "success"
                    : currentAvailability === "Limited"
                    ? "warn"
                    : "danger"
                }
                dot
              >
                {currentAvailability}
              </Badge>
            </div>
          </div>
        </div>

        {/* Contact */}
        <div className="space-y-1.5 rounded-lg border border-ink-100 dark:border-white/5 p-3">
          <a
            href={`mailto:${profile.email}`}
            className="flex items-center gap-2 text-xs text-ink-700 dark:text-ink-200 hover:text-brand-700 dark:hover:text-brand-300"
          >
            <Mail className="w-3.5 h-3.5" />
            <span className="truncate">{profile.email}</span>
          </a>
          <div className="flex items-center gap-2 text-xs text-ink-700 dark:text-ink-200">
            <Phone className="w-3.5 h-3.5" />
            {profile.phone}
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-700 dark:text-ink-200">
            <Clock className="w-3.5 h-3.5" />
            {profile.timezone}
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-700 dark:text-ink-200">
            <DollarSign className="w-3.5 h-3.5" />${currentRate}/hr
          </div>
        </div>

        {/* Editable controls */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Profile settings
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1">
                Status
              </label>
              <Select
                value={currentStatus}
                onChange={(e) => setStatusDraft(e.target.value as Profile["status"])}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </Select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1">
                Availability
              </label>
              <Select
                value={currentAvailability}
                onChange={(e) =>
                  setAvailabilityDraft(e.target.value as Profile["availability"])
                }
              >
                <option value="Available">Available</option>
                <option value="Limited">Limited</option>
                <option value="Booked">Booked</option>
              </Select>
            </div>
            <div>
              <label className="block text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1">
                Hourly rate ($)
              </label>
              <Input
                type="number"
                min={0}
                max={10000}
                value={currentRate}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  setRateDraft(Number.isFinite(n) ? n : 0);
                }}
              />
            </div>
          </div>
        </div>

        {/* Skills */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Skills
          </div>
          <div className="flex flex-wrap gap-1.5">
            {profile.skills.map((s) => (
              <Badge key={s} tone="neutral" className="text-[11px]">
                {s}
              </Badge>
            ))}
          </div>
        </div>

        {/* Metrics grid (6) */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Metrics
          </div>
          <div className="grid grid-cols-3 gap-2">
            {metrics.map((m) => (
              <div
                key={m.label}
                className="rounded-lg bg-ink-50 dark:bg-white/[0.03] px-2.5 py-2 text-center"
              >
                <div className="text-[10px] uppercase tracking-wider text-ink-500 dark:text-ink-400 font-medium">
                  {m.label}
                </div>
                <div className="mt-0.5 text-sm font-bold text-ink-900 dark:text-ink-100">
                  {m.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* External links */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Links
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={profile.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 dark:border-white/10 px-3 h-8 text-xs font-medium text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-white/5 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" /> LinkedIn
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
            <a
              href={profile.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 dark:border-white/10 px-3 h-8 text-xs font-medium text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-white/5 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" /> Portfolio
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>
        </div>

        {/* Notes */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Notes
          </div>
          <textarea
            rows={3}
            value={currentNotes}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="Strengths, target market, what works for this profile…"
            className={cn(
              "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
              "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none",
            )}
          />
        </div>

        {/* Recent applications */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Recent applications
          </div>
          {recentApps.length === 0 ? (
            <div className="text-xs text-ink-500 dark:text-ink-400">
              No applications yet.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {recentApps.map((a) => (
                <li
                  key={a.id}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg border border-ink-100 dark:border-white/5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                      {a.company}
                    </div>
                    <div className="text-[11px] text-ink-500 dark:text-ink-400 truncate">
                      {a.jobTitle} · {relativeTime(a.appliedAt)}
                    </div>
                  </div>
                  <Badge tone={STATUS_TONES[a.status]} dot className="shrink-0">
                    {a.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent leads */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Recent leads
          </div>
          {recentLeads.length === 0 ? (
            <div className="text-xs text-ink-500 dark:text-ink-400">No leads yet.</div>
          ) : (
            <ul className="space-y-1.5">
              {recentLeads.map((l) => (
                <li
                  key={l.id}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg border border-ink-100 dark:border-white/5"
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                      {l.company}
                    </div>
                    <div className="text-[11px] text-ink-500 dark:text-ink-400 truncate">
                      {l.contactName} · {relativeTime(l.lastActivity)}
                    </div>
                  </div>
                  <Badge tone={STAGE_TONES[l.stage]} dot className="shrink-0">
                    {l.stage}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Drawer>
  );
}
