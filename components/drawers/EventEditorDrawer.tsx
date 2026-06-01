import { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  Clock,
  Globe,
  Link as LinkIcon,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { api } from "@/lib/api";
import { useUI } from "@/components/ui-context/UIProvider";
import {
  COMMON_TIMEZONES,
  formatInTZ,
  tzAbbrev,
  wallTimeToUTC,
} from "@/lib/tz";
import { cn } from "@/lib/utils";
import type {
  EventAttendee,
  Interview,
  InterviewStatus,
  InterviewType,
  MeetingProvider,
} from "@/lib/types";

const TYPES: InterviewType[] = ["Screening", "Technical", "Client", "Final"];
const STATUSES: InterviewStatus[] = ["Scheduled", "Completed", "Cancelled"];
const PROVIDERS: { value: MeetingProvider; label: string }[] = [
  { value: "google-meet", label: "Google Meet" },
  { value: "zoom", label: "Zoom" },
  { value: "none", label: "No video link" },
];

interface FormState {
  title: string;
  company: string;
  profileName: string;
  developer: string;
  date: string; // yyyy-mm-dd, wall time in `timezone`
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  timezone: string;
  type: InterviewType;
  round: number;
  status: InterviewStatus;
  provider: MeetingProvider;
  meetingLink: string;
  attendees: EventAttendee[];
  notes: string;
}

function isoToWall(iso: string, tz: string): { date: string; time: string } {
  return {
    date: formatInTZ(iso, tz, "yyyy-MM-dd"),
    time: formatInTZ(iso, tz, "HH:mm"),
  };
}

function buildInitial(
  event: Interview | null,
  defaultTZ: string,
  defaultDate?: Date,
): FormState {
  if (event) {
    const tz = event.timezone || defaultTZ;
    const s = isoToWall(event.start, tz);
    const e = isoToWall(event.end, tz);
    return {
      title: event.title,
      company: event.company,
      profileName: event.profileName,
      developer: event.developer,
      date: s.date,
      startTime: s.time,
      endTime: e.time,
      timezone: tz,
      type: event.type,
      round: event.round,
      status: event.status,
      provider: event.provider ?? "none",
      meetingLink: event.meetingLink ?? "",
      attendees: event.attendees ?? [],
      notes: event.notes ?? "",
    };
  }
  const base = defaultDate ?? new Date();
  const startISO = new Date(base);
  startISO.setMinutes(0, 0, 0);
  if (startISO.getTime() < Date.now()) startISO.setHours(startISO.getHours() + 1);
  const s = isoToWall(startISO.toISOString(), defaultTZ);
  const endISO = new Date(startISO.getTime() + 60 * 60_000);
  const e = isoToWall(endISO.toISOString(), defaultTZ);
  return {
    title: "",
    company: "",
    // Profile + developer default-fill from the live caches inside the
    // component once they load (see effect below). Leaving these blank here.
    profileName: "",
    developer: "",
    date: s.date,
    startTime: s.time,
    endTime: e.time,
    timezone: defaultTZ,
    type: "Technical",
    round: 1,
    status: "Scheduled",
    provider: "google-meet",
    meetingLink: "",
    attendees: [],
    notes: "",
  };
}

export interface EventEditorDrawerProps {
  open: boolean;
  onClose: () => void;
  event: Interview | null;
  defaultDate?: Date;
  defaultTimezone: string;
  onSaved: (event: Interview, opts: { created: boolean; stubLink?: boolean }) => void;
  onDeleted: (id: string) => void;
  onError?: (message: string) => void;
}

export function EventEditorDrawer({
  open,
  onClose,
  event,
  defaultDate,
  defaultTimezone,
  onSaved,
  onDeleted,
  onError,
}: EventEditorDrawerProps) {
  const isEdit = !!event;
  const [form, setForm] = useState<FormState>(() =>
    buildInitial(event, defaultTimezone, defaultDate),
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (open) setForm(buildInitial(event, defaultTimezone, defaultDate));
  }, [open, event, defaultTimezone, defaultDate]);

  const { profilesCache, teamCache } = useUI();
  const developers = useMemo(
    () => teamCache.filter((t) => t.role === "developer"),
    [teamCache],
  );

  // Default-fill profile + developer from the live caches when creating a
  // new event. Don't override an explicit user choice or a value pre-filled
  // from `event` (the edit case).
  useEffect(() => {
    if (!open || isEdit) return;
    setForm((s) => ({
      ...s,
      profileName: s.profileName || profilesCache[0]?.name || "",
      developer: s.developer || developers[0]?.name || "",
    }));
  }, [open, isEdit, profilesCache, developers]);

  const startUTC = useMemo(() => {
    try {
      return wallTimeToUTC(form.date, form.startTime, form.timezone);
    } catch {
      return null;
    }
  }, [form.date, form.startTime, form.timezone]);
  const endUTC = useMemo(() => {
    try {
      return wallTimeToUTC(form.date, form.endTime, form.timezone);
    } catch {
      return null;
    }
  }, [form.date, form.endTime, form.timezone]);

  const validationError = useMemo(() => {
    if (!form.title.trim()) return "Title is required";
    if (!form.date || !form.startTime || !form.endTime) return "Date and time are required";
    if (!startUTC || !endUTC) return "Invalid date/time";
    if (new Date(endUTC) <= new Date(startUTC)) return "End must be after start";
    return null;
  }, [form, startUTC, endUTC]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSave() {
    if (validationError || !startUTC || !endUTC) {
      onError?.(validationError ?? "Invalid form");
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<Interview> & {
        title: string;
        start: string;
        end: string;
        timezone: string;
      } = {
        title: form.title.trim(),
        company: form.company.trim(),
        profileName: form.profileName,
        developer: form.developer,
        start: startUTC,
        end: endUTC,
        timezone: form.timezone,
        type: form.type,
        round: form.round,
        status: form.status,
        provider: form.provider,
        meetingLink: form.meetingLink.trim(),
        attendees: form.attendees,
        notes: form.notes.trim() || undefined,
      };
      if (isEdit && event) {
        const r = await api.interviews.update(event.id, payload);
        onSaved(r.data, { created: false });
      } else {
        const r = await api.interviews.create(payload);
        onSaved(r.data, { created: true, stubLink: r.stubLink });
      }
      onClose();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!event) return;
    if (!window.confirm(`Delete "${event.title}"? This can't be undone.`)) return;
    setDeleting(true);
    try {
      await api.interviews.delete(event.id);
      onDeleted(event.id);
      onClose();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeleting(false);
    }
  }

  const previewLocal =
    startUTC && endUTC
      ? `${formatInTZ(startUTC, form.timezone, "EEE, MMM d · h:mm a")} – ${formatInTZ(endUTC, form.timezone, "h:mm a")} (${tzAbbrev(startUTC, form.timezone)})`
      : "—";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit interview" : "Schedule interview"}
      subtitle={
        isEdit && event
          ? `${event.company} · ${event.profileName}`
          : "Times are stored in UTC and rendered in your viewer timezone."
      }
      footer={
        <>
          {isEdit && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleDelete}
              disabled={deleting || saving}
              className="mr-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={saving || !!validationError}
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Schedule"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Title */}
        <Field label="Title" required>
          <Input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Technical — Stripe"
          />
        </Field>

        {/* Company + Type + Round */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Field label="Company">
            <Input
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
              placeholder="Stripe"
            />
          </Field>
          <Field label="Type">
            <Select
              className="w-full"
              value={form.type}
              onChange={(e) => set("type", e.target.value as InterviewType)}
            >
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Round">
            <Select
              className="w-full"
              value={String(form.round)}
              onChange={(e) => set("round", parseInt(e.target.value, 10))}
            >
              {[1, 2, 3, 4, 5].map((r) => (
                <option key={r} value={r}>
                  Round {r}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Profile + Developer */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Profile">
            <Select
              className="w-full"
              value={form.profileName}
              onChange={(e) => set("profileName", e.target.value)}
            >
              {profilesCache.length === 0 && <option value="">Loading…</option>}
              {profilesCache.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Developer">
            <Select
              className="w-full"
              value={form.developer}
              onChange={(e) => set("developer", e.target.value)}
            >
              {developers.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Date / time / timezone */}
        <div className="rounded-xl border border-ink-100 dark:border-white/10 p-3 space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-500 dark:text-ink-400">
            <Calendar className="w-3.5 h-3.5" />
            When
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Date">
              <Input
                type="date"
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
              />
            </Field>
            <Field label="Start">
              <Input
                type="time"
                value={form.startTime}
                onChange={(e) => set("startTime", e.target.value)}
              />
            </Field>
            <Field label="End">
              <Input
                type="time"
                value={form.endTime}
                onChange={(e) => set("endTime", e.target.value)}
              />
            </Field>
          </div>
          <Field
            label={
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3 h-3" /> Event timezone
              </span>
            }
          >
            <Select
              className="w-full"
              value={form.timezone}
              onChange={(e) => set("timezone", e.target.value)}
            >
              {COMMON_TIMEZONES.includes(form.timezone) ? null : (
                <option value={form.timezone}>{form.timezone}</option>
              )}
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </Select>
          </Field>
          <div className="text-xs text-ink-500 dark:text-ink-400 inline-flex items-center gap-1.5">
            <Clock className="w-3 h-3" />
            <span className="font-mono">{previewLocal}</span>
          </div>
        </div>

        {/* Meeting link */}
        <div className="rounded-xl border border-ink-100 dark:border-white/10 p-3 space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium text-ink-500 dark:text-ink-400">
            <Video className="w-3.5 h-3.5" />
            Video conference
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Provider">
              <Select
                className="w-full"
                value={form.provider}
                onChange={(e) => set("provider", e.target.value as MeetingProvider)}
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label={
                <span className="inline-flex items-center gap-1.5">
                  <LinkIcon className="w-3 h-3" /> Link (auto-generated if blank)
                </span>
              }
            >
              <Input
                value={form.meetingLink}
                onChange={(e) => set("meetingLink", e.target.value)}
                placeholder={
                  form.provider === "zoom"
                    ? "https://zoom.us/j/…"
                    : form.provider === "google-meet"
                    ? "https://meet.google.com/…"
                    : ""
                }
              />
            </Field>
          </div>
        </div>

        {/* Attendees */}
        <AttendeesField
          attendees={form.attendees}
          onChange={(a) => set("attendees", a)}
        />

        {/* Status + Notes */}
        <Field label="Status">
          <Select
            className="w-full"
            value={form.status}
            onChange={(e) => set("status", e.target.value as InterviewStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>

        <Field label="Notes">
          <textarea
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            rows={3}
            placeholder="Prep notes, focus areas…"
            className={cn(
              "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
              "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none",
            )}
          />
        </Field>

        {validationError && (
          <div className="text-xs text-rose-600 dark:text-rose-400">
            {validationError}
          </div>
        )}
      </div>
    </Drawer>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 flex items-center gap-1">
        {label}
        {required && <span className="text-rose-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function AttendeesField({
  attendees,
  onChange,
}: {
  attendees: EventAttendee[];
  onChange: (a: EventAttendee[]) => void;
}) {
  const [draftEmail, setDraftEmail] = useState("");
  const [draftName, setDraftName] = useState("");

  function add() {
    const email = draftEmail.trim();
    if (!email || !email.includes("@")) return;
    if (attendees.some((a) => a.email.toLowerCase() === email.toLowerCase())) return;
    onChange([...attendees, { email, name: draftName.trim() || undefined, response: "pending" }]);
    setDraftEmail("");
    setDraftName("");
  }

  function remove(email: string) {
    onChange(attendees.filter((a) => a.email !== email));
  }

  return (
    <div className="rounded-xl border border-ink-100 dark:border-white/10 p-3 space-y-3">
      <div className="flex items-center gap-2 text-xs font-medium text-ink-500 dark:text-ink-400">
        <Users className="w-3.5 h-3.5" />
        Attendees
      </div>
      {attendees.length > 0 && (
        <ul className="space-y-1.5">
          {attendees.map((a) => (
            <li
              key={a.email}
              className="flex items-center justify-between gap-2 rounded-md bg-ink-50 dark:bg-white/5 px-2 py-1.5"
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-ink-900 dark:text-ink-100 truncate">
                  {a.name || a.email}
                </div>
                {a.name && (
                  <div className="text-[10px] text-ink-500 dark:text-ink-400 truncate">
                    {a.email}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="neutral" className="text-[10px]">
                  {a.response ?? "pending"}
                </Badge>
                <button
                  type="button"
                  onClick={() => remove(a.email)}
                  className="text-xs text-ink-500 dark:text-ink-400 hover:text-rose-500"
                  aria-label={`Remove ${a.email}`}
                >
                  ×
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
        <Input
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          placeholder="Name (optional)"
        />
        <Input
          value={draftEmail}
          onChange={(e) => setDraftEmail(e.target.value)}
          placeholder="email@company.com"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" size="sm" onClick={add}>
          Add
        </Button>
      </div>
    </div>
  );
}
