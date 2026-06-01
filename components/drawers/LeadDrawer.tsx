import { useEffect, useMemo, useState } from "react";
import {
  Mail,
  Phone,
  DollarSign,
  Bell,
  MessageSquare,
  Link2,
  PhoneCall,
  MessageCircle,
  Loader2,
} from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import type { CommLog, Lead, LeadStage } from "@/lib/types";
import { STAGE_TONES } from "@/lib/mock";
import { useApi } from "@/lib/api";
import { cn, relativeTime } from "@/lib/utils";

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

const PRIORITY_TONE: Record<Lead["priority"], "danger" | "warn" | "neutral"> = {
  High: "danger",
  Medium: "warn",
  Low: "neutral",
};

type LeadPatch = Partial<
  Pick<Lead, "stage" | "priority" | "notes" | "nextFollowUp">
>;

function channelIcon(channel: string) {
  switch (channel) {
    case "Email":
      return <Mail className="w-3.5 h-3.5" />;
    case "LinkedIn":
      return <Link2 className="w-3.5 h-3.5" />;
    case "Call":
      return <PhoneCall className="w-3.5 h-3.5" />;
    default:
      return <MessageCircle className="w-3.5 h-3.5" />;
  }
}

function toDateInputValue(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 10);
}

function fromDateInputValue(value: string): string | undefined {
  if (!value) return undefined;
  // Anchor to 9am local so the date displays consistently after round-trip
  const d = new Date(`${value}T09:00:00`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function LeadDrawer({
  lead,
  open,
  onClose,
  onSave,
}: {
  lead: Lead | null;
  open: boolean;
  onClose: () => void;
  onSave?: (patch: LeadPatch) => void;
}) {
  const [stage, setStage] = useState<LeadStage | null>(null);
  const [priority, setPriority] = useState<Lead["priority"] | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [followUp, setFollowUp] = useState<string | null>(null);

  // Reset draft form whenever a different lead opens
  useEffect(() => {
    setStage(null);
    setPriority(null);
    setNotes(null);
    setFollowUp(null);
  }, [lead?.id]);

  // Fetch comm history only when drawer is open with a lead
  const commsUrl =
    lead && open ? `/api/comms?leadId=${encodeURIComponent(lead.id)}` : null;
  const {
    data: commsData,
    loading: commsLoading,
    error: commsError,
  } = useApi<{ data: CommLog[]; count: number }>(commsUrl);

  const comms = commsData?.data ?? [];

  const currentStage = (stage ?? lead?.stage ?? "New Lead") as LeadStage;
  const currentPriority = (priority ?? lead?.priority ?? "Medium") as Lead["priority"];
  const currentNotes = notes ?? lead?.notes ?? "";
  const currentFollowUp = followUp ?? lead?.nextFollowUp ?? "";

  const dirty = useMemo(() => {
    if (!lead) return false;
    return (
      currentStage !== lead.stage ||
      currentPriority !== lead.priority ||
      currentNotes !== (lead.notes ?? "") ||
      currentFollowUp !== (lead.nextFollowUp ?? "")
    );
  }, [lead, currentStage, currentPriority, currentNotes, currentFollowUp]);

  if (!lead) return <Drawer open={open} onClose={onClose} title="Lead" />;

  const handleSave = () => {
    if (!onSave || !dirty) return;
    const patch: LeadPatch = {};
    if (currentStage !== lead.stage) patch.stage = currentStage;
    if (currentPriority !== lead.priority) patch.priority = currentPriority;
    if (currentNotes !== (lead.notes ?? "")) patch.notes = currentNotes;
    if (currentFollowUp !== (lead.nextFollowUp ?? "")) {
      patch.nextFollowUp = currentFollowUp || undefined;
    }
    onSave(patch);
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 flex-wrap">
          <span>{lead.company}</span>
          <Badge tone={PRIORITY_TONE[currentPriority]}>{currentPriority}</Badge>
          <Badge tone={STAGE_TONES[currentStage]} dot>
            {currentStage}
          </Badge>
        </div>
      }
      subtitle={`Contact: ${lead.contactName}`}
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
        {/* Contact + Estimated value */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3 space-y-2">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400">
              Contact
            </div>
            <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">
              {lead.contactName}
            </div>
            <a
              href={`mailto:${lead.contactEmail}`}
              className="flex items-center gap-1.5 text-xs text-brand-700 dark:text-brand-300 hover:underline truncate"
            >
              <Mail className="w-3 h-3 shrink-0" />
              <span className="truncate">{lead.contactEmail}</span>
            </a>
            {lead.contactPhone && (
              <div className="flex items-center gap-1.5 text-xs text-ink-600 dark:text-ink-300">
                <Phone className="w-3 h-3" />
                {lead.contactPhone}
              </div>
            )}
          </div>
          <div className="rounded-lg brand-gradient text-white p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-white/80">
              Estimated value
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-2xl font-bold">
              <DollarSign className="w-5 h-5" />
              {Math.round(lead.estimatedValue / 1000)}k
            </div>
            <div className="text-[11px] text-white/80 mt-0.5">
              Last activity {relativeTime(lead.lastActivity)}
            </div>
          </div>
        </div>

        {/* Profile + Dev */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1.5">
              Profile used
            </div>
            <div className="flex items-center gap-2">
              <Avatar name={lead.profileName} size={28} />
              <span className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                {lead.profileName}
              </span>
            </div>
          </div>
          <div className="rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-ink-500 dark:text-ink-400 mb-1.5">
              Assigned dev
            </div>
            {lead.assignedDev ? (
              <div className="flex items-center gap-2">
                <Avatar name={lead.assignedDev} size={28} />
                <span className="text-sm font-medium text-ink-900 dark:text-ink-100 truncate">
                  {lead.assignedDev}
                </span>
              </div>
            ) : (
              <div className="text-xs text-ink-500 dark:text-ink-400">
                Not assigned
              </div>
            )}
          </div>
        </div>

        {/* Tags */}
        {lead.tags.length > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
              Tags
            </div>
            <div className="flex flex-wrap gap-1.5">
              {lead.tags.map((t) => (
                <Badge key={t} tone="brand" className="text-[11px]">
                  {t}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Communication history */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
              Communication history
            </div>
            {!commsLoading && !commsError && comms.length > 0 && (
              <span className="text-[10px] text-ink-500 dark:text-ink-400">
                {comms.length} {comms.length === 1 ? "entry" : "entries"}
              </span>
            )}
          </div>

          {commsLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-ink-200 dark:border-white/10 p-6 text-xs text-ink-500 dark:text-ink-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading communications…
            </div>
          ) : commsError ? (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-900/10 p-3 text-xs text-rose-700 dark:text-rose-300">
              Failed to load communications: {commsError}
            </div>
          ) : comms.length === 0 ? (
            <div className="rounded-lg border border-dashed border-ink-200 dark:border-white/10 p-6 text-center text-xs text-ink-500 dark:text-ink-400">
              No communications logged yet for this lead.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {comms.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start gap-3 rounded-lg border border-ink-100 dark:border-white/5 p-3"
                >
                  <div
                    className={cn(
                      "shrink-0 mt-0.5 p-1.5 rounded-md",
                      c.direction === "outbound"
                        ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
                        : "bg-ink-100 text-ink-700 dark:bg-white/10 dark:text-ink-200"
                    )}
                  >
                    {channelIcon(c.channel)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-ink-900 dark:text-ink-100">
                        {c.channel}
                      </span>
                      <Badge
                        tone={c.direction === "outbound" ? "brand" : "neutral"}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {c.direction}
                      </Badge>
                      <span className="text-[11px] text-ink-500 dark:text-ink-400">
                        · {c.by}
                      </span>
                      <span className="text-[11px] text-ink-400 ml-auto">
                        {relativeTime(c.at)}
                      </span>
                    </div>
                    {c.subject && (
                      <div className="mt-1 text-[11px] font-medium text-ink-700 dark:text-ink-200 truncate">
                        {c.subject}
                      </div>
                    )}
                    <p className="mt-1 text-xs text-ink-700 dark:text-ink-200 leading-relaxed">
                      {c.preview}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Follow-up */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2">
            Follow-up
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-ink-100 dark:border-white/5 p-3">
            <div className="flex items-center gap-3 min-w-0">
              <Bell className="w-4 h-4 text-ink-400 shrink-0" />
              <div className="min-w-0">
                <input
                  type="date"
                  value={toDateInputValue(currentFollowUp)}
                  onChange={(e) =>
                    setFollowUp(fromDateInputValue(e.target.value) ?? "")
                  }
                  className={cn(
                    "rounded-md border border-ink-200 bg-white px-2 py-1 text-sm text-ink-900",
                    "dark:bg-white/5 dark:border-white/10 dark:text-ink-100",
                    "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
                  )}
                />
                <div className="mt-1 text-[11px] text-ink-500 dark:text-ink-400">
                  {currentFollowUp
                    ? relativeTime(currentFollowUp)
                    : "Set a follow-up date"}
                </div>
              </div>
            </div>
            {currentFollowUp && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFollowUp("")}
              >
                Clear
              </Button>
            )}
          </div>
        </div>

        {/* Change stage + priority */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-1.5 block">
              Stage
            </label>
            <Select
              value={currentStage}
              onChange={(e) => setStage(e.target.value as LeadStage)}
              className="w-full"
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-1.5 block">
              Priority
            </label>
            <Select
              value={currentPriority}
              onChange={(e) => setPriority(e.target.value as Lead["priority"])}
              className="w-full"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </Select>
          </div>
        </div>

        {/* Notes */}
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400 mb-2 flex items-center gap-2">
            <MessageSquare className="w-3 h-3" />
            Notes
          </div>
          <textarea
            rows={3}
            value={currentNotes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes — pain points, fit signals, comp expectations…"
            className={cn(
              "w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400",
              "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
              "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all resize-none"
            )}
          />
        </div>
      </div>
    </Drawer>
  );
}
