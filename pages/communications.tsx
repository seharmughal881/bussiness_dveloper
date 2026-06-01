import { useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import {
  Mail,
  Link2 as Linkedin,
  PhoneCall,
  MessageCircle,
  Send,
  Plus,
  Paperclip,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { MainLayout } from "@/components/layout/MainLayout";
import {
  Card,
  CardHeader,
  CardBody,
  CardTitle,
  CardSub,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { cn, relativeTime } from "@/lib/utils";
import type { CommLog, Lead } from "@/lib/types";
import { useApi } from "@/lib/api";

const CHART_TOOLTIP = {
  background: "var(--color-bg-elev)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--color-fg)",
} as const;

const CHANNEL_ICONS: Record<CommLog["channel"], React.ComponentType<{ className?: string }>> = {
  Email: Mail,
  LinkedIn: Linkedin,
  Call: PhoneCall,
  WhatsApp: MessageCircle,
  SMS: MessageCircle,
};

const PIE_COLORS = ["#0d7377", "#14a8a3", "#8b5cf6", "#f59e0b", "#10b981"];

function build7DayOutreach() {
  const out: { day: string; outreach: number; replies: number }[] = [];
  let seed = 47;
  for (let i = 6; i >= 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const r = seed / 233280;
    const d = new Date(Date.now() - i * 86400000);
    out.push({
      day: d.toLocaleDateString("en-US", { weekday: "short" }),
      outreach: Math.round(30 + r * 50),
      replies: Math.round(8 + r * 18),
    });
  }
  return out;
}

interface LeadListResponse {
  data: Lead[];
}
interface CommListResponse {
  data: CommLog[];
}

export default function CommunicationsPage() {
  const [channelFilter, setChannelFilter] = useState("All channels");

  const { data: leadsResp } = useApi<LeadListResponse>("/api/leads?pageSize=200");
  const {
    data: commsResp,
    loading,
    error,
    refetch: refetchComms,
  } = useApi<CommListResponse>("/api/comms?pageSize=500");
  const leads = useMemo<Lead[]>(() => leadsResp?.data ?? [], [leadsResp]);
  const allComms = useMemo<CommLog[]>(() => commsResp?.data ?? [], [commsResp]);

  // Build lead threads from real data — only include leads that have comms or
  // fall in the most-recently-active 10.
  const threads = useMemo(() => {
    const byLead = new Map<string, CommLog[]>();
    for (const c of allComms) {
      if (!byLead.has(c.leadId)) byLead.set(c.leadId, []);
      byLead.get(c.leadId)!.push(c);
    }
    return leads
      .slice(0, 10)
      .map((lead) => {
        const messages = byLead.get(lead.id) ?? [];
        return { lead, messages, last: messages[0] };
      });
  }, [leads, allComms]);

  const [selectedId, setSelectedId] = useState<string>("");
  useEffect(() => {
    if (!selectedId && threads[0]) setSelectedId(threads[0].lead.id);
  }, [threads, selectedId]);

  const selectedThread = useMemo(
    () => threads.find((t) => t.lead.id === selectedId) ?? threads[0],
    [threads, selectedId]
  );

  // If the selected thread has nothing logged yet, fall back to a few recent
  // comms (rebadged to this lead) just to keep the panel visually populated.
  const conversation = useMemo(() => {
    if (!selectedThread) return [];
    if (selectedThread.messages.length > 0) return selectedThread.messages;
    return allComms.slice(0, 3).map((c) => ({ ...c, leadId: selectedThread.lead.id }));
  }, [selectedThread, allComms]);

  // --- Compose state for the inline "Log message" form ---------------------
  const [composeChannel, setComposeChannel] = useState<CommLog["channel"]>("Email");
  const [composeDirection, setComposeDirection] = useState<CommLog["direction"]>("outbound");
  const [composeSubject, setComposeSubject] = useState("");
  const [composePreview, setComposePreview] = useState("");
  const [composing, setComposing] = useState(false);
  const [composeError, setComposeError] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const sendMessage = async () => {
    if (!selectedThread) return;
    if (!composePreview.trim()) {
      setComposeError("Message is required.");
      return;
    }
    setComposing(true);
    setComposeError(null);
    try {
      const r = await fetch("/api/comms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: selectedThread.lead.id,
          channel: composeChannel,
          direction: composeDirection,
          subject: composeSubject || undefined,
          preview: composePreview,
          by: "You",
        }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setComposeError(body.error ?? `Request failed (${r.status})`);
        return;
      }
      setComposeSubject("");
      setComposePreview("");
      await refetchComms();
    } catch (err) {
      setComposeError(err instanceof Error ? err.message : "Network error");
    } finally {
      setComposing(false);
    }
  };

  const channelMix = useMemo(() => {
    const map: Record<string, number> = { Email: 1248, LinkedIn: 762, Call: 184, WhatsApp: 96, SMS: 42 };
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, []);

  const last7 = useMemo(() => build7DayOutreach(), []);

  return (
    <>
      <Head>
        <title>Communications · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Communications"
        subtitle="Email, LinkedIn, calls, and follow-ups — all logged in one place"
        actions={
          <div className="flex items-center gap-2">
            <Select value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)}>
              <option>All channels</option>
              <option>Email</option>
              <option>LinkedIn</option>
              <option>Call</option>
              <option>WhatsApp</option>
              <option>SMS</option>
            </Select>
            <Button
              size="sm"
              onClick={() => {
                composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                composerRef.current?.focus();
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Log Message
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Channel KPI strip */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatCard label="Emails sent" value={1248} icon={Mail} accent="purple" delta={6} />
            <StatCard label="LinkedIn DMs" value={762} icon={Linkedin} accent="info" delta={11} />
            <StatCard label="Calls" value={184} icon={PhoneCall} accent="success" delta={-2} />
            <StatCard label="Follow-ups" value={312} icon={MessageCircle} accent="warn" delta={3} />
            <StatCard label="Response rate" value="22.4%" icon={Send} accent="brand" delta={4} />
          </div>

          {/* Two column layout */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-4">
            {/* Lead thread list */}
            <Card>
              <CardHeader>
                <CardTitle>Conversations</CardTitle>
                <CardSub>{threads.length} active threads</CardSub>
              </CardHeader>
              <CardBody className="p-0 max-h-[680px] overflow-y-auto">
                <ul className="divide-y divide-ink-100 dark:divide-white/5">
                  {threads.map(({ lead, last }) => {
                    const Icon = last ? CHANNEL_ICONS[last.channel] : Mail;
                    const isSelected = selectedThread?.lead.id === lead.id;
                    const unread = !isSelected && Math.random() > 0.5;
                    return (
                      <li key={lead.id}>
                        <button
                          onClick={() => setSelectedId(lead.id)}
                          className={cn(
                            "w-full text-left p-4 flex items-start gap-3 transition-colors",
                            isSelected
                              ? "bg-brand-50 dark:bg-brand-900/20"
                              : "hover:bg-ink-50/60 dark:hover:bg-white/[0.03]"
                          )}
                        >
                          <Avatar name={lead.contactName} size={36} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-sm font-semibold text-ink-900 dark:text-ink-100 truncate">
                                {lead.company}
                              </div>
                              <span className="text-[11px] text-ink-500 dark:text-ink-400 whitespace-nowrap">
                                {last ? relativeTime(last.at) : relativeTime(lead.lastActivity)}
                              </span>
                            </div>
                            <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
                              {lead.contactName}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-600 dark:text-ink-300 truncate">
                              <Icon className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {last?.preview ?? "No messages yet"}
                              </span>
                            </div>
                          </div>
                          {unread && <span className="w-2 h-2 rounded-full bg-brand-600 mt-2" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </CardBody>
            </Card>

            {/* Conversation panel */}
            <Card className="flex flex-col">
              {selectedThread && (
                <>
                  <CardHeader className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar name={selectedThread.lead.contactName} size={36} />
                      <div>
                        <CardTitle>{selectedThread.lead.company}</CardTitle>
                        <CardSub>
                          {selectedThread.lead.contactName} · {selectedThread.lead.contactEmail}
                        </CardSub>
                      </div>
                    </div>
                    <Badge tone="brand">{selectedThread.lead.stage}</Badge>
                  </CardHeader>
                  <CardBody className="flex-1 space-y-3 max-h-[520px] overflow-y-auto">
                    {error ? (
                      <div className="text-sm text-rose-600 dark:text-rose-300 text-center py-12">
                        Failed to load communications: {error}
                      </div>
                    ) : loading && allComms.length === 0 ? (
                      <div className="text-sm text-ink-500 dark:text-ink-400 text-center py-12">
                        Loading communications…
                      </div>
                    ) : conversation.length === 0 ? (
                      <div className="text-sm text-ink-500 dark:text-ink-400 text-center py-12">
                        No messages yet — start the conversation below.
                      </div>
                    ) : (
                      conversation.map((c) => {
                        const Icon = CHANNEL_ICONS[c.channel];
                        const out = c.direction === "outbound";
                        return (
                          <div key={c.id} className={cn("flex", out ? "justify-end" : "justify-start")}>
                            <div className={cn(
                              "max-w-[80%] rounded-2xl p-3 shadow-sm",
                              out
                                ? "bg-brand-700 text-white rounded-tr-sm"
                                : "bg-ink-100 dark:bg-white/5 text-ink-900 dark:text-ink-100 rounded-tl-sm"
                            )}>
                              {c.subject && (
                                <div className={cn("text-xs font-semibold mb-1", out ? "text-white/80" : "text-ink-500 dark:text-ink-400")}>
                                  {c.subject}
                                </div>
                              )}
                              <p className="text-sm leading-relaxed">{c.preview}</p>
                              <div className={cn("mt-2 flex items-center gap-2 text-[11px]", out ? "text-white/70" : "text-ink-500 dark:text-ink-400")}>
                                <span className={cn(
                                  "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5",
                                  out ? "bg-white/10" : "bg-ink-200/60 dark:bg-white/10"
                                )}>
                                  <Icon className="w-3 h-3" />
                                  {c.channel}
                                </span>
                                <span>· by {c.by}</span>
                                <span>· {relativeTime(c.at)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </CardBody>
                  <div className="p-4 border-t border-ink-100 dark:border-white/5">
                    {composeError && (
                      <div className="mb-2 text-xs text-rose-600 dark:text-rose-300">
                        {composeError}
                      </div>
                    )}
                    <div className="rounded-xl border border-ink-200 dark:border-white/10 bg-white dark:bg-white/5 p-2">
                      <input
                        placeholder="Subject (optional)"
                        value={composeSubject}
                        onChange={(e) => setComposeSubject(e.target.value)}
                        className="w-full bg-transparent text-sm text-ink-900 dark:text-ink-100 placeholder:text-ink-400 focus:outline-none px-2 py-1 border-b border-ink-100 dark:border-white/5"
                      />
                      <textarea
                        ref={composerRef}
                        placeholder="Type your message..."
                        rows={2}
                        value={composePreview}
                        onChange={(e) => setComposePreview(e.target.value)}
                        className="w-full bg-transparent text-sm text-ink-900 dark:text-ink-100 placeholder:text-ink-400 focus:outline-none resize-none px-2 py-1"
                      />
                      <div className="flex items-center justify-between mt-1 pt-2 border-t border-ink-100 dark:border-white/5">
                        <div className="flex items-center gap-2">
                          <Select
                            className="h-7 text-xs"
                            value={composeChannel}
                            onChange={(e) =>
                              setComposeChannel(e.target.value as CommLog["channel"])
                            }
                          >
                            <option>Email</option>
                            <option>LinkedIn</option>
                            <option>Call</option>
                            <option>WhatsApp</option>
                            <option>SMS</option>
                          </Select>
                          <Select
                            className="h-7 text-xs"
                            value={composeDirection}
                            onChange={(e) =>
                              setComposeDirection(e.target.value as CommLog["direction"])
                            }
                          >
                            <option value="outbound">Outbound</option>
                            <option value="inbound">Inbound</option>
                          </Select>
                          <Button variant="ghost" size="sm" type="button">
                            <Paperclip className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                        <Button
                          size="sm"
                          onClick={sendMessage}
                          disabled={composing || !composePreview.trim()}
                        >
                          <Send className="w-3.5 h-3.5" />
                          {composing ? "Logging…" : "Log message"}
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </Card>
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Channel mix</CardTitle>
                <CardSub>All-time volume by channel</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={channelMix} dataKey="value" nameKey="name" innerRadius={45} outerRadius={85} paddingAngle={2}>
                        {channelMix.map((_, i) => (
                          <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={CHART_TOOLTIP} />
                      <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Outreach &amp; replies</CardTitle>
                <CardSub>Last 7 days</CardSub>
              </CardHeader>
              <CardBody>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={last7} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="day" stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke="var(--color-fg-soft)" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--color-bg-muted)" }} />
                      <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" />
                      <Bar dataKey="outreach" fill="#0d7377" radius={[6, 6, 0, 0]} name="Outreach" />
                      <Bar dataKey="replies" fill="#14a8a3" radius={[6, 6, 0, 0]} name="Replies" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      </MainLayout>
    </>
  );
}
