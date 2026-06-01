import { useEffect, useMemo, useState } from "react";
import { Video, Clock, MapPin } from "lucide-react";
import { format } from "date-fns";
import { Drawer } from "@/components/ui/Drawer";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import type { Interview } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPE_BADGE: Record<Interview["type"], "brand" | "purple" | "warn" | "pink"> = {
  Screening: "brand",
  Technical: "purple",
  Client: "warn",
  Final: "pink",
};

const STATUS_TONE: Record<Interview["status"], "info" | "success" | "danger"> = {
  Scheduled: "info",
  Completed: "success",
  Cancelled: "danger",
};

const ALL_STATUSES: Interview["status"][] = ["Scheduled", "Completed", "Cancelled"];

type InterviewPatch = Partial<Pick<Interview, "status" | "notes" | "feedback">>;

export function InterviewDrawer({
  interview,
  open,
  onClose,
  onSave,
}: {
  interview: Interview | null;
  open: boolean;
  onClose: () => void;
  onSave?: (patch: InterviewPatch) => void;
}) {
  const [statusDraft, setStatusDraft] = useState<Interview["status"] | null>(null);
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState<string | null>(null);

  useEffect(() => {
    setStatusDraft(null);
    setNotesDraft(null);
    setFeedbackDraft(null);
  }, [interview?.id]);

  const currentStatus = (statusDraft ?? interview?.status ?? "Scheduled") as Interview["status"];
  const currentNotes = notesDraft ?? interview?.notes ?? "";
  const currentFeedback = feedbackDraft ?? interview?.feedback ?? "";

  const dirty = useMemo(() => {
    if (!interview) return false;
    return (
      currentStatus !== interview.status ||
      currentNotes !== (interview.notes ?? "") ||
      currentFeedback !== (interview.feedback ?? "")
    );
  }, [interview, currentStatus, currentNotes, currentFeedback]);

  if (!interview) return <Drawer open={open} onClose={onClose} title="Interview" />;

  const start = new Date(interview.start);
  const end = new Date(interview.end);

  const handleSave = () => {
    if (!onSave || !dirty) return;
    const patch: InterviewPatch = {};
    if (currentStatus !== interview.status) patch.status = currentStatus;
    if (currentNotes !== (interview.notes ?? "")) patch.notes = currentNotes;
    if (currentFeedback !== (interview.feedback ?? "")) patch.feedback = currentFeedback;
    onSave(patch);
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 flex-wrap">
          <span>{interview.title}</span>
          <Badge tone={TYPE_BADGE[interview.type]}>{interview.type}</Badge>
          <Badge tone={STATUS_TONE[currentStatus]} dot>
            {currentStatus}
          </Badge>
        </div>
      }
      subtitle={`${interview.company} · Round ${interview.round}`}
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
        {/* Time + meeting link */}
        <div className="rounded-lg border border-ink-100 dark:border-white/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-ink-100">
            <Clock className="w-4 h-4 text-ink-400" />
            {format(start, "EEE, MMM d, yyyy")}
          </div>
          <div className="text-sm text-ink-700 dark:text-ink-200">
            {format(start, "h:mm a")} – {format(end, "h:mm a")}{" "}
            <span className="text-ink-500 dark:text-ink-400">
              ({interview.timezone})
            </span>
          </div>
          <a
            href={interview.meetingLink}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button className="w-full" size="lg">
              <Video className="w-4 h-4" />
              Join meeting
            </Button>
          </a>
        </div>

        {/* People */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1.5">
              Profile used
            </div>
            <div className="flex items-center gap-2">
              <Avatar name={interview.profileName} size={28} />
              <span className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                {interview.profileName}
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1.5">
              Developer
            </div>
            <div className="flex items-center gap-2">
              <Avatar name={interview.developer} size={28} />
              <span className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                {interview.developer}
              </span>
            </div>
          </div>
        </div>

        {/* Round + Status */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-ink-500 dark:text-ink-400 font-medium">
              Round
            </div>
            <div className="text-sm font-bold text-ink-900 dark:text-ink-100 mt-0.5">
              Round {interview.round}
            </div>
          </div>
          <div className="rounded-lg bg-ink-50 dark:bg-white/[0.03] px-3 py-2.5">
            <div className="text-[10px] uppercase tracking-wider text-ink-500 dark:text-ink-400 font-medium">
              Status
            </div>
            <Select
              className="mt-1"
              value={currentStatus}
              onChange={(e) => setStatusDraft(e.target.value as Interview["status"])}
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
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
            placeholder="Prep notes, focus areas, expected questions…"
            className={cn(
              "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
              "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none"
            )}
          />
        </div>

        {/* Feedback form when completed */}
        {currentStatus === "Completed" && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
              Feedback
            </div>
            <textarea
              rows={4}
              value={currentFeedback}
              onChange={(e) => setFeedbackDraft(e.target.value)}
              placeholder="What stood out? Concerns? Recommended next step?"
              className={cn(
                "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
                "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
                "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none"
              )}
            />
          </div>
        )}

        {/* Footer location */}
        <div className="flex items-center gap-1.5 text-[11px] text-ink-500 dark:text-ink-400">
          <MapPin className="w-3 h-3" />
          {interview.timezone}
        </div>
      </div>
    </Drawer>
  );
}
