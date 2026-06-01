import { useEffect, useMemo, useState } from "react";
import {
  ExternalLink,
  MapPin,
  Briefcase,
  DollarSign,
  Globe,
  CheckCircle2,
  Circle,
  Paperclip,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Select } from "@/components/ui/Input";
import type { Application, ApplicationStatus } from "@/lib/types";
import { STATUS_TONES } from "@/lib/mock";
import { cn, relativeTime } from "@/lib/utils";

const ALL_STATUSES: ApplicationStatus[] = [
  "Applied",
  "Viewed",
  "Recruiter Responded",
  "Screening Scheduled",
  "Interview Scheduled",
  "Offer Received",
  "Rejected",
  "Closed",
  "Ghosted",
];

type ApplicationPatch = Partial<Pick<Application, "status" | "notes">>;

const TIMELINE_STAGES: ApplicationStatus[] = [
  "Applied",
  "Viewed",
  "Recruiter Responded",
  "Screening Scheduled",
  "Interview Scheduled",
  "Offer Received",
];

const TONE_DOT: Record<string, string> = {
  brand: "bg-brand-600",
  neutral: "bg-ink-500",
  success: "bg-emerald-500",
  warn: "bg-amber-500",
  danger: "bg-rose-500",
  info: "bg-sky-500",
  purple: "bg-violet-500",
  pink: "bg-pink-500",
};

const MOCK_ATTACHMENTS = [
  { name: "Resume_v2.pdf", size: "182 KB" },
  { name: "CoverLetter.docx", size: "44 KB" },
  { name: "JD_snapshot.png", size: "612 KB" },
];

const MOCK_COMMENTS = [
  {
    by: "Hamza Tariq",
    at: new Date(Date.now() - 3 * 3600000).toISOString(),
    body: "Reached out to the recruiter via LinkedIn. Awaiting reply.",
  },
  {
    by: "Sarah Khan",
    at: new Date(Date.now() - 22 * 3600000).toISOString(),
    body: "Tailored the resume to emphasize payments experience.",
  },
  {
    by: "Ayesha Noor",
    at: new Date(Date.now() - 2 * 86400000).toISOString(),
    body: "Worth a follow-up if no response by EOD Friday.",
  },
];

export function ApplicationDrawer({
  application,
  open,
  onClose,
  onSave,
}: {
  application: Application | null;
  open: boolean;
  onClose: () => void;
  onSave?: (patch: ApplicationPatch) => void;
}) {
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);

  // Reset draft state whenever a different application opens.
  useEffect(() => {
    setStatusDraft(null);
    setNotesDraft(null);
  }, [application?.id]);

  const currentStatus = (statusDraft ?? application?.status ?? "Applied") as ApplicationStatus;
  const currentNotes = notesDraft ?? application?.notes ?? "";

  const dirty = useMemo(() => {
    if (!application) return false;
    return (
      currentStatus !== application.status ||
      currentNotes !== (application.notes ?? "")
    );
  }, [application, currentStatus, currentNotes]);

  if (!application) {
    return <Drawer open={open} onClose={onClose} title="Application" />;
  }

  const tone = STATUS_TONES[currentStatus];
  const currentIdx = TIMELINE_STAGES.indexOf(currentStatus);

  const handleSave = () => {
    if (!onSave || !dirty) return;
    const patch: ApplicationPatch = {};
    if (currentStatus !== application.status) patch.status = currentStatus;
    if (currentNotes !== (application.notes ?? "")) patch.notes = currentNotes;
    onSave(patch);
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 flex-wrap">
          <span>{application.company}</span>
          <Badge tone="neutral">{application.portal}</Badge>
          <Badge tone={tone} dot>
            {currentStatus}
          </Badge>
        </div>
      }
      subtitle={`${application.jobTitle} · ${application.location}`}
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
        {/* Top meta */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400">
              Profile used
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <Avatar name={application.profileName} size={24} />
              <span className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                {application.profileName}
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400">
              Applied by · date
            </div>
            <div className="mt-1.5 text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
              {application.appliedBy}
            </div>
            <div className="text-[11px] text-ink-500 dark:text-ink-400">
              {relativeTime(application.appliedAt)}
            </div>
          </div>
        </div>

        {/* Job title + link */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Role
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Briefcase className="w-4 h-4 text-ink-400" />
            <span className="text-sm font-semibold text-ink-900 dark:text-ink-100">
              {application.jobTitle}
            </span>
            <a
              href={application.jobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-brand-700 dark:text-brand-300 hover:underline"
            >
              <ExternalLink className="w-3 h-3" />
              View posting
            </a>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-1 text-ink-500 dark:text-ink-400">
                <DollarSign className="w-3 h-3" /> Salary
              </div>
              <div className="mt-0.5 font-semibold text-ink-900 dark:text-ink-100">
                {application.salary}
              </div>
            </div>
            <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-1 text-ink-500 dark:text-ink-400">
                <MapPin className="w-3 h-3" /> Location
              </div>
              <div className="mt-0.5 font-semibold text-ink-900 dark:text-ink-100 truncate">
                {application.location}
              </div>
            </div>
            <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-1 text-ink-500 dark:text-ink-400">
                <Globe className="w-3 h-3" /> Mode
              </div>
              <div className="mt-0.5 font-semibold text-ink-900 dark:text-ink-100">
                {application.workMode}
              </div>
            </div>
          </div>
        </div>

        {/* Tech stack */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Tech stack
          </div>
          <div className="flex flex-wrap gap-1.5">
            {application.techStack.map((t) => (
              <Badge key={t} tone="brand" className="text-[11px]">
                {t}
              </Badge>
            ))}
          </div>
        </div>

        {/* Status editor */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Status
          </div>
          <Select
            value={currentStatus}
            onChange={(e) => setStatusDraft(e.target.value as ApplicationStatus)}
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>
        </div>

        {/* Timeline */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-3">
            Timeline
          </div>
          <ol className="relative ml-1.5">
            <span className="absolute left-2 top-2 bottom-2 w-px bg-ink-200 dark:bg-white/10" />
            {TIMELINE_STAGES.map((stage, idx) => {
              const reached = currentIdx >= 0 && idx <= currentIdx;
              return (
                <li key={stage} className="relative flex items-start gap-3 pb-3 last:pb-0">
                  {reached ? (
                    <CheckCircle2 className="relative z-10 w-4 h-4 text-brand-600 dark:text-brand-400 mt-0.5 bg-white dark:bg-[var(--color-bg-elev)] rounded-full" />
                  ) : (
                    <Circle className="relative z-10 w-4 h-4 text-ink-300 dark:text-ink-600 mt-0.5 bg-white dark:bg-[var(--color-bg-elev)] rounded-full" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={cn(
                        "text-sm font-medium",
                        reached
                          ? "text-ink-900 dark:text-ink-100"
                          : "text-ink-500 dark:text-ink-400"
                      )}
                    >
                      {stage}
                    </div>
                    {idx === currentIdx && (
                      <div className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] text-ink-500 dark:text-ink-400">
                        <span
                          className={cn("w-1.5 h-1.5 rounded-full", TONE_DOT[tone])}
                        />
                        Current status
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Notes */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Notes
          </div>
          <textarea
            rows={4}
            value={currentNotes}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="Add context, recruiter quirks, or salary nuance…"
            className={cn(
              "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
              "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none",
            )}
          />
        </div>

        {/* Attachments */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Attachments
          </div>
          <ul className="space-y-1.5">
            {MOCK_ATTACHMENTS.map((f) => (
              <li
                key={f.name}
                className="flex items-center gap-3 px-3 py-2 rounded-lg border border-ink-100 dark:border-white/5 hover:bg-ink-50/60 dark:hover:bg-white/[0.02] transition-colors"
              >
                <Paperclip className="w-3.5 h-3.5 text-ink-400 shrink-0" />
                <span className="flex-1 text-sm text-ink-900 dark:text-ink-100 truncate">
                  {f.name}
                </span>
                <span className="text-[11px] text-ink-500 dark:text-ink-400 shrink-0">
                  {f.size}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Comments */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Comments
          </div>
          <textarea
            rows={3}
            placeholder="Add a comment…"
            className={cn(
              "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
              "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none"
            )}
          />
          <ul className="mt-3 space-y-3">
            {MOCK_COMMENTS.map((c, i) => (
              <li key={i} className="flex items-start gap-3">
                <Avatar name={c.by} size={28} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-ink-900 dark:text-ink-100">
                      {c.by}
                    </span>
                    <span className="text-[11px] text-ink-500 dark:text-ink-400">
                      {relativeTime(c.at)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-sm text-ink-700 dark:text-ink-200">
                    {c.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Drawer>
  );
}
