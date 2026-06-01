import { useEffect, useState } from "react";
import { X, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import type { ApplicationStatus } from "@/lib/types";
import { useUI } from "@/components/ui-context/UIProvider";

export type CreateType =
  | "application"
  | "lead"
  | "interview"
  | "profile"
  | "goal";

const TABS: { key: CreateType; label: string }[] = [
  { key: "application", label: "New Application" },
  { key: "lead", label: "New Lead" },
  { key: "interview", label: "New Interview" },
  { key: "profile", label: "New Profile" },
  { key: "goal", label: "New Goal" },
];

const PORTALS = [
  "LinkedIn",
  "Indeed",
  "RemoteOK",
  "Wellfound",
  "Upwork",
  "Dice",
  "FlexJobs",
  "WeWorkRemotely",
];

const APP_STATUSES = [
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

const LEAD_STAGES = [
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

const TIMEZONES = [
  "America/Los_Angeles",
  "America/New_York",
  "America/Toronto",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Karachi",
  "Asia/Dubai",
  "Asia/Singapore",
];

const INTERVIEW_TYPES = ["Screening", "Technical", "Client", "Final"];
const DURATIONS = ["30 min", "45 min", "60 min", "90 min"];

function Field({
  label,
  children,
  full,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
}) {
  return (
    <div className={cn(full && "sm:col-span-2")}>
      <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
        {label}
      </label>
      {children}
    </div>
  );
}

function FormSection({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>;
}

interface ApplicationFormProps {
  onCancel: () => void;
  onSuccess: (app: { id: string; company: string; jobTitle: string }) => void;
}

interface AppFormState {
  company: string;
  jobTitle: string;
  portal: string;
  jobUrl: string;
  profileId: string;
  salary: string;
  location: string;
  workMode: "Remote" | "Hybrid" | "Onsite";
  techStack: string;
  status: ApplicationStatus;
}

const INITIAL_APP_FORM: AppFormState = {
  company: "",
  jobTitle: "",
  portal: "LinkedIn",
  jobUrl: "",
  profileId: "",
  salary: "",
  location: "",
  workMode: "Remote",
  techStack: "",
  status: "Applied",
};

function ApplicationForm({ onCancel, onSuccess }: ApplicationFormProps) {
  const { profilesCache } = useUI();
  const [form, setForm] = useState<AppFormState>(INITIAL_APP_FORM);
  // Default-select the first profile once the cache loads, but don't override
  // a user's explicit choice.
  useEffect(() => {
    if (!form.profileId && profilesCache[0]) {
      setForm((s) => ({ ...s, profileId: profilesCache[0].id }));
    }
  }, [profilesCache, form.profileId]);
  const [submitting, setSubmitting] = useState(false);
  // Stores either a general error message, or a duplicate-detection payload
  // with the existing application's id so we can offer a "View existing" link.
  const [error, setError] = useState<
    | { kind: "general"; message: string }
    | { kind: "duplicate"; message: string; existingId: string }
    | null
  >(null);

  const set = <K extends keyof AppFormState>(key: K, value: AppFormState[K]) =>
    setForm((s) => ({ ...s, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    // Light client-side checks — the API re-validates with zod.
    if (!form.company.trim() || !form.jobTitle.trim()) {
      setError({ kind: "general", message: "Company and job title are required." });
      return;
    }
    if (!form.jobUrl.trim()) {
      setError({ kind: "general", message: "Job URL is required." });
      return;
    }

    setSubmitting(true);
    try {
      const techStack = form.techStack
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const r = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: form.company,
          jobTitle: form.jobTitle,
          portal: form.portal,
          jobUrl: form.jobUrl,
          profileId: form.profileId,
          location: form.location,
          workMode: form.workMode,
          salary: form.salary,
          techStack,
          status: form.status,
        }),
      });

      if (r.status === 409) {
        const body = (await r.json().catch(() => ({}))) as {
          message?: string;
          existing?: { id?: string };
        };
        setError({
          kind: "duplicate",
          message: body.message ?? "This application already exists for the selected profile.",
          existingId: body.existing?.id ?? "",
        });
        return;
      }

      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setError({ kind: "general", message: body.error ?? `Request failed (${r.status})` });
        return;
      }

      const body = (await r.json()) as { data: { id: string; company: string; jobTitle: string } };
      onSuccess(body.data);
    } catch (err) {
      setError({
        kind: "general",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="p-5 max-h-[60vh] overflow-y-auto">
        {error && (
          <div
            className={cn(
              "mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
              error.kind === "duplicate"
                ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200"
                : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200"
            )}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div>{error.message}</div>
              {error.kind === "duplicate" && error.existingId && (
                <div className="mt-1 text-xs opacity-80">
                  Existing application id: <code>{error.existingId}</code>
                </div>
              )}
            </div>
          </div>
        )}

        <FormSection>
          <Field label="Company" full>
            <Input
              placeholder="e.g. Stripe"
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Job title" full>
            <Input
              placeholder="e.g. Senior Full-Stack Engineer"
              value={form.jobTitle}
              onChange={(e) => set("jobTitle", e.target.value)}
              required
            />
          </Field>
          <Field label="Portal">
            <Select
              className="w-full"
              value={form.portal}
              onChange={(e) => set("portal", e.target.value)}
            >
              {PORTALS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <Field label="Job URL">
            <Input
              placeholder="https://…"
              value={form.jobUrl}
              onChange={(e) => set("jobUrl", e.target.value)}
              required
              type="url"
            />
          </Field>
          <Field label="Profile used">
            <Select
              className="w-full"
              value={form.profileId}
              onChange={(e) => set("profileId", e.target.value)}
            >
              {profilesCache.length === 0 && <option value="">Loading…</option>}
              {profilesCache.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Salary range">
            <Input
              placeholder="$140k–$180k"
              value={form.salary}
              onChange={(e) => set("salary", e.target.value)}
            />
          </Field>
          <Field label="Location">
            <Input
              placeholder="Remote (US)"
              value={form.location}
              onChange={(e) => set("location", e.target.value)}
              required
            />
          </Field>
          <Field label="Work mode">
            <Select
              className="w-full"
              value={form.workMode}
              onChange={(e) => set("workMode", e.target.value as AppFormState["workMode"])}
            >
              <option>Remote</option>
              <option>Hybrid</option>
              <option>Onsite</option>
            </Select>
          </Field>
          <Field label="Tech stack (comma separated)" full>
            <Input
              placeholder="React, Node.js, PostgreSQL"
              value={form.techStack}
              onChange={(e) => set("techStack", e.target.value)}
            />
          </Field>
          <Field label="Status" full>
            <Select
              className="w-full"
              value={form.status}
              onChange={(e) => set("status", e.target.value as ApplicationStatus)}
            >
              {APP_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
        </FormSection>
      </div>

      <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

interface LeadFormState {
  company: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  profileId: string;
  assignedDevId: string;
  stage: string;
  priority: "Low" | "Medium" | "High";
  estimatedValue: string;
  tags: string;
}

interface LeadFormProps {
  onCancel: () => void;
  onSuccess: (data: { id: string; company: string }) => void;
}

function LeadForm({ onCancel, onSuccess }: LeadFormProps) {
  const { profilesCache, teamCache } = useUI();
  const devs = teamCache.filter((t) => t.role === "developer");
  const [form, setForm] = useState<LeadFormState>({
    company: "",
    contactName: "",
    contactEmail: "",
    contactPhone: "",
    profileId: "",
    assignedDevId: "",
    stage: "New Lead",
    priority: "Medium",
    estimatedValue: "",
    tags: "",
  });
  useEffect(() => {
    if (!form.profileId && profilesCache[0]) {
      setForm((s) => ({ ...s, profileId: profilesCache[0].id }));
    }
  }, [profilesCache, form.profileId]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<
    | { kind: "general"; message: string }
    | { kind: "duplicate"; message: string; existingId?: string }
    | null
  >(null);

  const set = <K extends keyof LeadFormState>(k: K, v: LeadFormState[K]) =>
    setForm((s) => ({ ...s, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!form.company.trim() || !form.contactName.trim() || !form.contactEmail.trim()) {
      setError({ kind: "general", message: "Company, contact name, and email are required." });
      return;
    }

    setSubmitting(true);
    try {
      const tags = form.tags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const r = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: form.company,
          contactName: form.contactName,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone || undefined,
          profileId: form.profileId,
          assignedDevId: form.assignedDevId || undefined,
          stage: form.stage,
          priority: form.priority,
          estimatedValue: parseInt(form.estimatedValue || "0", 10),
          tags,
        }),
      });

      if (r.status === 409) {
        const body = (await r.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
          existing?: { id?: string };
        };
        setError({
          kind: "duplicate",
          message: body.message ?? body.error ?? "This lead already exists for the selected profile.",
          existingId: body.existing?.id,
        });
        return;
      }

      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setError({ kind: "general", message: body.error ?? `Request failed (${r.status})` });
        return;
      }

      const body = (await r.json()) as { data: { id: string; company: string } };
      onSuccess(body.data);
    } catch (err) {
      setError({
        kind: "general",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="p-5 max-h-[60vh] overflow-y-auto">
        {error && (
          <div
            className={cn(
              "mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
              error.kind === "duplicate"
                ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200"
                : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200"
            )}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div>{error.message}</div>
              {error.kind === "duplicate" && error.existingId && (
                <div className="mt-1 text-xs opacity-80">
                  Existing lead id: <code>{error.existingId}</code>
                </div>
              )}
            </div>
          </div>
        )}

        <FormSection>
          <Field label="Company">
            <Input
              placeholder="e.g. Linear"
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Contact name">
            <Input
              placeholder="e.g. Jordan Lee"
              value={form.contactName}
              onChange={(e) => set("contactName", e.target.value)}
              required
            />
          </Field>
          <Field label="Contact email" full>
            <Input
              type="email"
              placeholder="recruiter@company.com"
              value={form.contactEmail}
              onChange={(e) => set("contactEmail", e.target.value)}
              required
            />
          </Field>
          <Field label="Contact phone">
            <Input
              placeholder="+1 415 555 0142"
              value={form.contactPhone}
              onChange={(e) => set("contactPhone", e.target.value)}
            />
          </Field>
          <Field label="Profile used">
            <Select
              className="w-full"
              value={form.profileId}
              onChange={(e) => set("profileId", e.target.value)}
            >
              {profilesCache.length === 0 && <option value="">Loading…</option>}
              {profilesCache.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Assigned dev">
            <Select
              className="w-full"
              value={form.assignedDevId}
              onChange={(e) => set("assignedDevId", e.target.value)}
            >
              <option value="">— Unassigned —</option>
              {devs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Stage">
            <Select
              className="w-full"
              value={form.stage}
              onChange={(e) => set("stage", e.target.value)}
            >
              {LEAD_STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select
              className="w-full"
              value={form.priority}
              onChange={(e) => set("priority", e.target.value as LeadFormState["priority"])}
            >
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </Select>
          </Field>
          <Field label="Estimated value (USD)">
            <Input
              type="number"
              placeholder="120000"
              value={form.estimatedValue}
              onChange={(e) => set("estimatedValue", e.target.value)}
            />
          </Field>
          <Field label="Tags (comma separated)" full>
            <Input
              placeholder="fintech, saas"
              value={form.tags}
              onChange={(e) => set("tags", e.target.value)}
            />
          </Field>
        </FormSection>
      </div>

      <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

interface InterviewFormState {
  title: string;
  company: string;
  type: "Screening" | "Technical" | "Client" | "Final";
  profileId: string;
  developerId: string;
  date: string;
  time: string;
  durationMin: number;
  round: number;
  meetingLink: string;
  timezone: string;
  notes: string;
}

// Compute the UTC ISO instant corresponding to the given wall-clock
// date+time *in* the given IANA timezone. We use Intl.DateTimeFormat to
// resolve what the same UTC moment looks like in that zone, then shift
// the naive timestamp by the difference. Two-pass to handle DST cleanly.
function wallTimeInZoneToUTC(
  date: string,
  time: string,
  timeZone: string,
): Date | null {
  const naive = new Date(`${date}T${time}:00Z`); // treat input as UTC initially
  if (Number.isNaN(naive.getTime())) return null;
  const offset = (utcMs: number): number => {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = dtf.formatToParts(new Date(utcMs));
    const get = (t: string) =>
      Number(parts.find((p) => p.type === t)?.value ?? "0");
    let h = get("hour");
    if (h === 24) h = 0;
    const asUTC = Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      h,
      get("minute"),
      get("second"),
    );
    return asUTC - utcMs;
  };
  // Second pass corrects for DST gaps/folds.
  const o1 = offset(naive.getTime());
  const o2 = offset(naive.getTime() - o1);
  return new Date(naive.getTime() - o2);
}

interface InterviewFormProps {
  onCancel: () => void;
  onSuccess: (data: { id: string; title: string }) => void;
}

// Map UI duration label → minutes.
const DURATION_MIN: Record<string, number> = {
  "30 min": 30,
  "45 min": 45,
  "60 min": 60,
  "90 min": 90,
};

function InterviewForm({ onCancel, onSuccess }: InterviewFormProps) {
  const { profilesCache, teamCache } = useUI();
  const devs = teamCache.filter((t) => t.role === "developer");
  const browserTz =
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : "UTC";
  const defaultTz = TIMEZONES.includes(browserTz) ? browserTz : TIMEZONES[0];
  const [form, setForm] = useState<InterviewFormState>({
    title: "",
    company: "",
    type: "Technical",
    profileId: "",
    developerId: "",
    date: "",
    time: "",
    durationMin: 60,
    round: 1,
    meetingLink: "",
    timezone: defaultTz,
    notes: "",
  });
  useEffect(() => {
    if (!form.profileId && profilesCache[0]) {
      setForm((s) => ({ ...s, profileId: profilesCache[0].id }));
    }
  }, [profilesCache, form.profileId]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ kind: "general"; message: string } | null>(null);

  const set = <K extends keyof InterviewFormState>(k: K, v: InterviewFormState[K]) =>
    setForm((s) => ({ ...s, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!form.title.trim() || !form.date || !form.time || !form.profileId) {
      setError({
        kind: "general",
        message: "Title, profile, date, and time are required.",
      });
      return;
    }

    // Interpret the date + time inputs as a wall-clock instant in the
    // *selected* IANA timezone, then convert to a UTC ISO string. This way
    // the server stores the right moment regardless of the BD user's
    // browser locale.
    const start = wallTimeInZoneToUTC(form.date, form.time, form.timezone);
    if (!start) {
      setError({ kind: "general", message: "Invalid date/time." });
      return;
    }
    const end = new Date(start.getTime() + form.durationMin * 60_000);
    const tz = form.timezone;

    setSubmitting(true);
    try {
      const r = await fetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          company: form.company,
          type: form.type,
          profileId: form.profileId,
          developerId: form.developerId || undefined,
          start: start.toISOString(),
          end: end.toISOString(),
          meetingLink: form.meetingLink,
          round: form.round,
          timezone: tz,
          status: "Scheduled",
          notes: form.notes || undefined,
        }),
      });

      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setError({ kind: "general", message: body.error ?? `Request failed (${r.status})` });
        return;
      }

      const body = (await r.json()) as { data: { id: string; title: string } };
      onSuccess(body.data);
    } catch (err) {
      setError({
        kind: "general",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="p-5 max-h-[60vh] overflow-y-auto">
        {error && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">{error.message}</div>
          </div>
        )}

        <FormSection>
          <Field label="Title" full>
            <Input
              placeholder="e.g. Technical — Stripe"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Company">
            <Input
              placeholder="e.g. Stripe"
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
            />
          </Field>
          <Field label="Type">
            <Select
              className="w-full"
              value={form.type}
              onChange={(e) => set("type", e.target.value as InterviewFormState["type"])}
            >
              {INTERVIEW_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Profile used">
            <Select
              className="w-full"
              value={form.profileId}
              onChange={(e) => set("profileId", e.target.value)}
            >
              {profilesCache.length === 0 && <option value="">Loading…</option>}
              {profilesCache.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Developer">
            <Select
              className="w-full"
              value={form.developerId}
              onChange={(e) => set("developerId", e.target.value)}
            >
              <option value="">— Unassigned —</option>
              {devs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Date">
            <Input
              type="date"
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
              required
            />
          </Field>
          <Field label="Time">
            <Input
              type="time"
              value={form.time}
              onChange={(e) => set("time", e.target.value)}
              required
            />
          </Field>
          <Field label="Duration">
            <Select
              className="w-full"
              value={String(form.durationMin)}
              onChange={(e) => set("durationMin", parseInt(e.target.value, 10))}
            >
              {DURATIONS.map((label) => (
                <option key={label} value={DURATION_MIN[label]}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Round">
            <Select
              className="w-full"
              value={String(form.round)}
              onChange={(e) => set("round", parseInt(e.target.value, 10))}
            >
              {[1, 2, 3, 4].map((r) => (
                <option key={r} value={r}>
                  Round {r}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Timezone" full>
            <Select
              className="w-full"
              value={form.timezone}
              onChange={(e) => set("timezone", e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </Select>
          </Field>
          <Field label="Meeting link" full>
            <Input
              placeholder="https://meet.google.com/…"
              value={form.meetingLink}
              onChange={(e) => set("meetingLink", e.target.value)}
            />
          </Field>
          <Field label="Notes" full>
            <textarea
              rows={3}
              placeholder="Prep notes, focus areas…"
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              className={cn(
                "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
                "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
                "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none"
              )}
            />
          </Field>
        </FormSection>
      </div>

      <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

interface ProfileFormState {
  name: string;
  nationality: string;
  email: string;
  phone: string;
  linkedinUrl: string;
  portfolioUrl: string;
  hourlyRate: string;
  timezone: string;
  experienceYears: string;
  availability: "Available" | "Limited" | "Booked";
  status: "Active" | "Inactive";
  skills: string;
}

const INITIAL_PROFILE_FORM: ProfileFormState = {
  name: "",
  nationality: "",
  email: "",
  phone: "",
  linkedinUrl: "",
  portfolioUrl: "",
  hourlyRate: "",
  timezone: "America/Los_Angeles",
  experienceYears: "",
  availability: "Available",
  status: "Active",
  skills: "",
};

interface ProfileFormProps {
  onCancel: () => void;
  onSuccess: (data: { id: string; name: string }) => void;
}

function ProfileForm({ onCancel, onSuccess }: ProfileFormProps) {
  const [form, setForm] = useState<ProfileFormState>(INITIAL_PROFILE_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<
    | { kind: "general"; message: string }
    | { kind: "duplicate"; message: string; existingId?: string }
    | null
  >(null);

  const set = <K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) =>
    setForm((s) => ({ ...s, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!form.name.trim() || !form.email.trim() || !form.nationality.trim()) {
      setError({ kind: "general", message: "Name, nationality, and email are required." });
      return;
    }

    setSubmitting(true);
    try {
      const skills = form.skills
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const r = await fetch("/api/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          nationality: form.nationality,
          email: form.email,
          phone: form.phone,
          linkedinUrl: form.linkedinUrl,
          portfolioUrl: form.portfolioUrl,
          skills,
          experienceYears: parseInt(form.experienceYears || "0", 10),
          availability: form.availability,
          hourlyRate: parseInt(form.hourlyRate || "0", 10),
          timezone: form.timezone,
          status: form.status,
        }),
      });

      if (r.status === 409) {
        const body = (await r.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
          existing?: { id?: string };
        };
        setError({
          kind: "duplicate",
          message: body.message ?? body.error ?? "A profile with this email already exists.",
          existingId: body.existing?.id,
        });
        return;
      }

      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setError({ kind: "general", message: body.error ?? `Request failed (${r.status})` });
        return;
      }

      const body = (await r.json()) as { data: { id: string; name: string } };
      onSuccess(body.data);
    } catch (err) {
      setError({
        kind: "general",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="p-5 max-h-[60vh] overflow-y-auto">
        {error && (
          <div
            className={cn(
              "mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
              error.kind === "duplicate"
                ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200"
                : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200"
            )}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div>{error.message}</div>
              {error.kind === "duplicate" && error.existingId && (
                <div className="mt-1 text-xs opacity-80">
                  Existing profile id: <code>{error.existingId}</code>
                </div>
              )}
            </div>
          </div>
        )}

        <FormSection>
          <Field label="Full name">
            <Input
              placeholder="e.g. Freddie Carter"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Nationality">
            <Input
              placeholder="e.g. United States"
              value={form.nationality}
              onChange={(e) => set("nationality", e.target.value)}
              required
            />
          </Field>
          <Field label="Email">
            <Input
              type="email"
              placeholder="name@codlinx.com"
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
              required
            />
          </Field>
          <Field label="Phone">
            <Input
              placeholder="+1 415 555 0142"
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </Field>
          <Field label="LinkedIn URL" full>
            <Input
              placeholder="https://linkedin.com/in/…"
              value={form.linkedinUrl}
              onChange={(e) => set("linkedinUrl", e.target.value)}
            />
          </Field>
          <Field label="Portfolio URL" full>
            <Input
              placeholder="https://…"
              value={form.portfolioUrl}
              onChange={(e) => set("portfolioUrl", e.target.value)}
            />
          </Field>
          <Field label="Hourly rate (USD)">
            <Input
              type="number"
              placeholder="95"
              value={form.hourlyRate}
              onChange={(e) => set("hourlyRate", e.target.value)}
            />
          </Field>
          <Field label="Timezone">
            <Select
              className="w-full"
              value={form.timezone}
              onChange={(e) => set("timezone", e.target.value)}
            >
              {TIMEZONES.map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </Select>
          </Field>
          <Field label="Experience (years)">
            <Input
              type="number"
              placeholder="7"
              value={form.experienceYears}
              onChange={(e) => set("experienceYears", e.target.value)}
            />
          </Field>
          <Field label="Availability">
            <Select
              className="w-full"
              value={form.availability}
              onChange={(e) =>
                set("availability", e.target.value as ProfileFormState["availability"])
              }
            >
              <option>Available</option>
              <option>Limited</option>
              <option>Booked</option>
            </Select>
          </Field>
          <Field label="Status">
            <Select
              className="w-full"
              value={form.status}
              onChange={(e) => set("status", e.target.value as ProfileFormState["status"])}
            >
              <option>Active</option>
              <option>Inactive</option>
            </Select>
          </Field>
          <Field label="Skills (comma separated)" full>
            <Input
              placeholder="React, Node.js, TypeScript"
              value={form.skills}
              onChange={(e) => set("skills", e.target.value)}
            />
          </Field>
        </FormSection>
      </div>

      <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

interface GoalFormState {
  title: string;
  target: string;
  current: string;
  unit: string;
  period: "Daily" | "Weekly" | "Monthly";
  owner: string;
  dueDate: string;
  status: "On Track" | "At Risk" | "Behind" | "Completed";
}

interface GoalFormProps {
  onCancel: () => void;
  onSuccess: (data: { id: string; title: string }) => void;
}

function GoalForm({ onCancel, onSuccess }: GoalFormProps) {
  const { teamCache } = useUI();
  const owners = ["BD Team", ...teamCache.map((t) => t.name)];
  const [form, setForm] = useState<GoalFormState>({
    title: "",
    target: "",
    current: "0",
    unit: "",
    period: "Weekly",
    owner: "BD Team",
    dueDate: "",
    status: "On Track",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<
    | { kind: "general"; message: string }
    | { kind: "duplicate"; message: string; existingId?: string }
    | null
  >(null);

  const set = <K extends keyof GoalFormState>(k: K, v: GoalFormState[K]) =>
    setForm((s) => ({ ...s, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const target = parseInt(form.target, 10);
    const current = parseInt(form.current || "0", 10);
    if (!form.title.trim() || !form.unit.trim() || !form.dueDate) {
      setError({ kind: "general", message: "Title, unit, and due date are required." });
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setError({ kind: "general", message: "Target must be a positive number." });
      return;
    }

    setSubmitting(true);
    try {
      // Convert the date input (YYYY-MM-DD) to ISO so zod's .datetime() accepts it.
      const dueDateIso = new Date(`${form.dueDate}T23:59:59.000Z`).toISOString();
      const r = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          target,
          current,
          unit: form.unit,
          period: form.period,
          owner: form.owner,
          dueDate: dueDateIso,
          status: form.status,
        }),
      });

      if (r.status === 409) {
        const body = (await r.json().catch(() => ({}))) as {
          message?: string;
          error?: string;
          existing?: { id?: string };
        };
        setError({
          kind: "duplicate",
          message: body.message ?? body.error ?? "A matching goal already exists.",
          existingId: body.existing?.id,
        });
        return;
      }

      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setError({ kind: "general", message: body.error ?? `Request failed (${r.status})` });
        return;
      }

      const body = (await r.json()) as { data: { id: string; title: string } };
      onSuccess(body.data);
    } catch (err) {
      setError({
        kind: "general",
        message: err instanceof Error ? err.message : "Network error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="p-5 max-h-[60vh] overflow-y-auto">
        {error && (
          <div
            className={cn(
              "mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
              error.kind === "duplicate"
                ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200"
                : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200"
            )}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1">
              <div>{error.message}</div>
              {error.kind === "duplicate" && error.existingId && (
                <div className="mt-1 text-xs opacity-80">
                  Existing goal id: <code>{error.existingId}</code>
                </div>
              )}
            </div>
          </div>
        )}

        <FormSection>
          <Field label="Title" full>
            <Input
              placeholder="e.g. Daily Applications"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Target">
            <Input
              type="number"
              placeholder="50"
              value={form.target}
              onChange={(e) => set("target", e.target.value)}
              required
            />
          </Field>
          <Field label="Current">
            <Input
              type="number"
              placeholder="0"
              value={form.current}
              onChange={(e) => set("current", e.target.value)}
            />
          </Field>
          <Field label="Unit">
            <Input
              placeholder="apps"
              value={form.unit}
              onChange={(e) => set("unit", e.target.value)}
              required
            />
          </Field>
          <Field label="Period">
            <Select
              className="w-full"
              value={form.period}
              onChange={(e) => set("period", e.target.value as GoalFormState["period"])}
            >
              <option>Daily</option>
              <option>Weekly</option>
              <option>Monthly</option>
            </Select>
          </Field>
          <Field label="Owner">
            <Select
              className="w-full"
              value={form.owner}
              onChange={(e) => set("owner", e.target.value)}
            >
              {owners.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select
              className="w-full"
              value={form.status}
              onChange={(e) => set("status", e.target.value as GoalFormState["status"])}
            >
              <option>On Track</option>
              <option>At Risk</option>
              <option>Behind</option>
              <option>Completed</option>
            </Select>
          </Field>
          <Field label="Due date">
            <Input
              type="date"
              value={form.dueDate}
              onChange={(e) => set("dueDate", e.target.value)}
              required
            />
          </Field>
        </FormSection>
      </div>

      <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}

export interface CreatedPayload {
  type: CreateType;
  // Optional structured data the caller may use (e.g., an id to refetch or
  // open in a drawer). Only set for forms that talk to the API.
  data?: { id: string; [key: string]: unknown };
}

export function CreateModal({
  open,
  initialType,
  onClose,
  onCreated,
}: {
  open: boolean;
  initialType: CreateType | null;
  onClose: () => void;
  onCreated: (payload: CreatedPayload) => void;
}) {
  const [type, setType] = useState<CreateType>(initialType ?? "application");

  // When opening, sync type from initialType
  useEffect(() => {
    if (open && initialType) setType(initialType);
  }, [open, initialType]);

  // Esc to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Body lock
  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  if (!open) return null;

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 z-50 bg-ink-900/50 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-8 overflow-y-auto pointer-events-none"
        )}
      >
        <div
          className={cn(
            "relative w-full max-w-2xl rounded-2xl shadow-[var(--shadow-pop)]",
            "bg-white dark:bg-[var(--color-bg-elev)]",
            "border border-ink-200 dark:border-white/10",
            "overflow-hidden mt-8 pointer-events-auto"
          )}
        >
          {/* Header with tabs */}
          <div className="border-b border-ink-100 dark:border-white/5">
            <div className="flex items-center justify-between px-4 sm:px-5 pt-4">
              <div className="text-base font-semibold text-ink-900 dark:text-ink-100">
                Create
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-2 sm:px-3 pb-2 overflow-x-auto">
              <div className="flex items-center gap-1 w-max">
                {TABS.map((t) => {
                  const active = t.key === type;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setType(t.key)}
                      className={cn(
                        "px-3 h-8 rounded-md text-xs font-medium whitespace-nowrap transition-colors",
                        active
                          ? "bg-brand-50 text-brand-800 ring-1 ring-brand-200 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-700/50"
                          : "text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Body */}
          {type === "application" ? (
            // Form is self-contained (renders its own form + footer) because
            // it owns submission to /api/applications.
            <ApplicationForm
              onCancel={onClose}
              onSuccess={(data) => onCreated({ type: "application", data })}
            />
          ) : type === "profile" ? (
            <ProfileForm
              onCancel={onClose}
              onSuccess={(data) => onCreated({ type: "profile", data })}
            />
          ) : type === "lead" ? (
            <LeadForm
              onCancel={onClose}
              onSuccess={(data) => onCreated({ type: "lead", data })}
            />
          ) : type === "goal" ? (
            <GoalForm
              onCancel={onClose}
              onSuccess={(data) => onCreated({ type: "goal", data })}
            />
          ) : (
            <InterviewForm
              onCancel={onClose}
              onSuccess={(data) => onCreated({ type: "interview", data })}
            />
          )}
        </div>
      </div>
    </>
  );
}
