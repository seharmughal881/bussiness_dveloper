import { useState } from "react";
import Head from "next/head";
import {
  User as UserIcon,
  Building2,
  Users,
  Plug,
  Bell,
  Shield,
  CreditCard,
  UploadCloud,
  Camera,
  Sun,
  Moon,
  Check,
  Plus,
  LogOut,
  Monitor,
  Smartphone,
  Tablet,
} from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import {
  Card,
  CardHeader,
  CardBody,
  CardTitle,
  CardSub,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { Progress } from "@/components/ui/Progress";
import { CURRENT_USER, TEAM } from "@/lib/mock";
import { cn } from "@/lib/utils";

type Tab = "Profile" | "Workspace" | "Team & Roles" | "Integrations" | "Notifications" | "Security" | "Billing";

const TABS: { key: Tab; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "Profile", icon: UserIcon },
  { key: "Workspace", icon: Building2 },
  { key: "Team & Roles", icon: Users },
  { key: "Integrations", icon: Plug },
  { key: "Notifications", icon: Bell },
  { key: "Security", icon: Shield },
  { key: "Billing", icon: CreditCard },
];

const INTEGRATIONS = [
  { name: "Google Calendar", desc: "Sync interviews and follow-ups to your calendar.", color: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300", connected: true },
  { name: "Outlook", desc: "Connect your Microsoft 365 calendar and inbox.", color: "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300", connected: false },
  { name: "Zoom", desc: "Auto-create meeting links for interviews.", color: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300", connected: true },
  { name: "Google Meet", desc: "Native Google Meet links for scheduled rounds.", color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300", connected: true },
  { name: "Slack", desc: "Push notifications and standup reports to channels.", color: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300", connected: false },
  { name: "LinkedIn", desc: "Log outreach and reply tracking from LinkedIn DMs.", color: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300", connected: true },
  { name: "Gmail", desc: "Track cold emails, replies, and follow-up sequences.", color: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300", connected: false },
];

const ROLE_TONES: Record<string, "brand" | "purple" | "success" | "neutral"> = {
  super_admin: "purple",
  admin: "brand",
  bd: "success",
  developer: "neutral",
};

interface NotifPref {
  label: string;
  email: boolean;
  inApp: boolean;
  slack: boolean;
}

interface Session {
  id: string;
  device: string;
  icon: React.ComponentType<{ className?: string }>;
  location: string;
  lastActive: string;
  current: boolean;
}

const SESSIONS: Session[] = [
  { id: "s1", device: "MacBook Pro · Chrome", icon: Monitor, location: "Karachi, PK", lastActive: "Active now", current: true },
  { id: "s2", device: "iPhone 15 · Safari", icon: Smartphone, location: "Karachi, PK", lastActive: "2 hours ago", current: false },
  { id: "s3", device: "iPad Pro · Safari", icon: Tablet, location: "Lahore, PK", lastActive: "3 days ago", current: false },
];

const COLOR_SWATCHES = ["#0d7377", "#8b5cf6", "#f59e0b", "#10b981", "#ec4899", "#0ea5e9", "#f43f5e"];

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("Profile");
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [brandColor, setBrandColor] = useState(COLOR_SWATCHES[0]);
  const [twoFA, setTwoFA] = useState(true);

  const [notifPrefs, setNotifPrefs] = useState<NotifPref[]>([
    { label: "New interview scheduled", email: true, inApp: true, slack: false },
    { label: "Lead moved stage", email: true, inApp: true, slack: false },
    { label: "Goal at risk", email: false, inApp: true, slack: false },
    { label: "Follow-up due", email: true, inApp: true, slack: false },
    { label: "Daily standup report", email: true, inApp: false, slack: false },
    { label: "Weekly summary", email: true, inApp: false, slack: false },
  ]);

  const toggleNotif = (idx: number, key: keyof Omit<NotifPref, "label">) => {
    setNotifPrefs((prev) => prev.map((p, i) => (i === idx ? { ...p, [key]: !p[key] } : p)));
  };

  return (
    <>
      <Head>
        <title>Settings · Codlinx BD</title>
      </Head>
      <MainLayout title="Settings" subtitle="Workspace, team, integrations, and security">
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
          {/* Tabs sidebar */}
          <Card className="p-3 h-fit">
            <nav className="flex flex-col gap-1">
              {TABS.map(({ key, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={cn(
                    "inline-flex items-center gap-3 h-10 px-3 rounded-lg text-sm font-medium transition-colors text-left",
                    tab === key
                      ? "bg-brand-700 text-white shadow-sm"
                      : "text-ink-700 dark:text-ink-200 hover:bg-ink-50 dark:hover:bg-white/5"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {key}
                </button>
              ))}
            </nav>
          </Card>

          {/* Content */}
          <div className="fade-in-up" key={tab}>
            {tab === "Profile" && (
              <Card>
                <CardHeader>
                  <CardTitle>Profile</CardTitle>
                  <CardSub>Update your personal information</CardSub>
                </CardHeader>
                <CardBody className="space-y-6">
                  <div className="flex items-center gap-5">
                    <Avatar name={CURRENT_USER.name} size={80} />
                    <div>
                      <Button variant="outline" size="sm">
                        <Camera className="w-3.5 h-3.5" />
                        Change avatar
                      </Button>
                      <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">JPG or PNG. Max 2 MB.</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Full name</label>
                      <Input defaultValue={CURRENT_USER.name} />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Email</label>
                      <Input type="email" defaultValue={CURRENT_USER.email} />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Phone</label>
                      <Input defaultValue="+92 300 1234567" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Timezone</label>
                      <Select defaultValue="Asia/Karachi" className="w-full">
                        <option>Asia/Karachi</option>
                        <option>America/New_York</option>
                        <option>America/Los_Angeles</option>
                        <option>Europe/London</option>
                        <option>Europe/Berlin</option>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Language</label>
                      <Select defaultValue="English (US)" className="w-full">
                        <option>English (US)</option>
                        <option>English (UK)</option>
                        <option>Urdu</option>
                        <option>German</option>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Role</label>
                      <Input defaultValue="Super Admin" disabled />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-4 border-t border-ink-100 dark:border-white/5">
                    <Button variant="outline">Cancel</Button>
                    <Button>Save changes</Button>
                  </div>
                </CardBody>
              </Card>
            )}

            {tab === "Workspace" && (
              <Card>
                <CardHeader>
                  <CardTitle>Workspace</CardTitle>
                  <CardSub>Customize how your portal looks and feels</CardSub>
                </CardHeader>
                <CardBody className="space-y-6">
                  <div>
                    <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Workspace name</label>
                    <Input defaultValue="Codlinx BD" className="max-w-md" />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-2">Logo</label>
                    <div className="max-w-md rounded-xl border-2 border-dashed border-ink-200 dark:border-white/10 p-6 text-center hover:border-brand-500 transition-colors">
                      <UploadCloud className="w-8 h-8 mx-auto text-ink-400" />
                      <p className="mt-2 text-sm text-ink-700 dark:text-ink-200 font-medium">Drop your logo here, or browse</p>
                      <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">SVG, PNG, or JPG · up to 5 MB</p>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-2">Brand color</label>
                    <div className="flex items-center gap-2">
                      {COLOR_SWATCHES.map((c) => (
                        <button
                          key={c}
                          onClick={() => setBrandColor(c)}
                          className={cn(
                            "w-9 h-9 rounded-lg shadow-sm transition-transform hover:scale-110 inline-flex items-center justify-center",
                            brandColor === c && "ring-2 ring-offset-2 ring-offset-[var(--color-bg-elev)] ring-brand-500"
                          )}
                          style={{ background: c }}
                          aria-label={c}
                        >
                          {brandColor === c && <Check className="w-4 h-4 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-2">Theme</label>
                    <div className="inline-flex items-center gap-2 rounded-lg border border-ink-200 dark:border-white/10 p-1">
                      <button
                        onClick={() => setTheme("light")}
                        className={cn(
                          "inline-flex items-center gap-2 h-8 px-3 rounded-md text-xs font-medium transition",
                          theme === "light" ? "bg-brand-700 text-white" : "text-ink-600 dark:text-ink-300"
                        )}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        Light
                      </button>
                      <button
                        onClick={() => setTheme("dark")}
                        className={cn(
                          "inline-flex items-center gap-2 h-8 px-3 rounded-md text-xs font-medium transition",
                          theme === "dark" ? "bg-brand-700 text-white" : "text-ink-600 dark:text-ink-300"
                        )}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        Dark
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-4 border-t border-ink-100 dark:border-white/5">
                    <Button>Save workspace</Button>
                  </div>
                </CardBody>
              </Card>
            )}

            {tab === "Team & Roles" && (
              <Card>
                <CardHeader className="flex items-center justify-between">
                  <div>
                    <CardTitle>Team &amp; Roles</CardTitle>
                    <CardSub>Manage members and their permissions</CardSub>
                  </div>
                  <Button>
                    <Plus className="w-3.5 h-3.5" />
                    Invite member
                  </Button>
                </CardHeader>
                <CardBody className="p-0">
                  <Table>
                    <THead>
                      <TR className="hover:bg-transparent">
                        <TH>Member</TH>
                        <TH>Email</TH>
                        <TH>Role</TH>
                        <TH>Team</TH>
                        <TH>Last active</TH>
                        <TH className="text-right">Actions</TH>
                      </TR>
                    </THead>
                    <tbody>
                      {TEAM.map((u, idx) => (
                        <TR key={u.id}>
                          <TD>
                            <div className="flex items-center gap-2.5">
                              <Avatar name={u.name} size={32} />
                              <span className="font-medium text-ink-900 dark:text-ink-100">{u.name}</span>
                            </div>
                          </TD>
                          <TD className="text-ink-600 dark:text-ink-300">{u.email}</TD>
                          <TD>
                            <Badge tone={ROLE_TONES[u.role] ?? "neutral"}>
                              {u.role.replace("_", " ")}
                            </Badge>
                          </TD>
                          <TD className="text-ink-600 dark:text-ink-300">{u.team}</TD>
                          <TD className="text-ink-500 dark:text-ink-400">
                            {idx === 0 ? "Active now" : `${1 + idx} ${idx > 1 ? "days" : "hour"} ago`}
                          </TD>
                          <TD className="text-right">
                            <Button variant="outline" size="sm" disabled={u.id === CURRENT_USER.id}>
                              Remove
                            </Button>
                          </TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                </CardBody>
              </Card>
            )}

            {tab === "Integrations" && (
              <Card>
                <CardHeader>
                  <CardTitle>Integrations</CardTitle>
                  <CardSub>Connect your favorite tools</CardSub>
                </CardHeader>
                <CardBody>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {INTEGRATIONS.map((i) => (
                      <div key={i.name} className="rounded-xl border border-ink-200 dark:border-white/10 p-4 flex items-start gap-3">
                        <span className={cn("inline-flex w-10 h-10 items-center justify-center rounded-lg font-bold text-sm shrink-0", i.color)}>
                          {i.name.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">{i.name}</div>
                            {i.connected && <Badge tone="success" dot>Connected</Badge>}
                          </div>
                          <p className="mt-1 text-xs text-ink-600 dark:text-ink-300 leading-relaxed">{i.desc}</p>
                          <div className="mt-3">
                            {i.connected ? (
                              <Button variant="outline" size="sm">Disconnect</Button>
                            ) : (
                              <Button size="sm">Connect</Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardBody>
              </Card>
            )}

            {tab === "Notifications" && (
              <Card>
                <CardHeader>
                  <CardTitle>Notifications</CardTitle>
                  <CardSub>Choose what reaches you and where</CardSub>
                </CardHeader>
                <CardBody className="p-0">
                  <Table>
                    <THead>
                      <TR className="hover:bg-transparent">
                        <TH>Event</TH>
                        <TH className="text-center">Email</TH>
                        <TH className="text-center">In-app</TH>
                        <TH className="text-center">Slack</TH>
                      </TR>
                    </THead>
                    <tbody>
                      {notifPrefs.map((p, idx) => (
                        <TR key={p.label}>
                          <TD className="font-medium text-ink-900 dark:text-ink-100">{p.label}</TD>
                          {(["email", "inApp", "slack"] as const).map((k) => {
                            const enabled = p[k];
                            const disabled = k === "slack";
                            return (
                              <TD key={k} className="text-center">
                                <button
                                  disabled={disabled}
                                  onClick={() => toggleNotif(idx, k)}
                                  className={cn(
                                    "w-10 h-6 rounded-full relative transition-colors",
                                    enabled && !disabled ? "bg-brand-700" : "bg-ink-200 dark:bg-white/10",
                                    disabled && "opacity-40 cursor-not-allowed"
                                  )}
                                >
                                  <span
                                    className={cn(
                                      "absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all",
                                      enabled && !disabled ? "left-[18px]" : "left-0.5"
                                    )}
                                  />
                                </button>
                              </TD>
                            );
                          })}
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                  <div className="p-4 text-[11px] text-ink-500 dark:text-ink-400 border-t border-ink-100 dark:border-white/5">
                    Slack integration is coming soon and currently disabled.
                  </div>
                </CardBody>
              </Card>
            )}

            {tab === "Security" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Two-factor authentication</CardTitle>
                    <CardSub>Add an extra layer of security with TOTP</CardSub>
                  </CardHeader>
                  <CardBody className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">
                        2FA is {twoFA ? "enabled" : "disabled"}
                      </div>
                      <p className="text-xs text-ink-500 dark:text-ink-400 mt-0.5">
                        {twoFA
                          ? "You'll be asked for a code on every new sign-in."
                          : "We strongly recommend enabling 2FA."}
                      </p>
                    </div>
                    <button
                      onClick={() => setTwoFA(!twoFA)}
                      className={cn(
                        "w-12 h-7 rounded-full relative transition-colors",
                        twoFA ? "bg-brand-700" : "bg-ink-200 dark:bg-white/10"
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-sm transition-all",
                          twoFA ? "left-[22px]" : "left-0.5"
                        )}
                      />
                    </button>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Active sessions</CardTitle>
                    <CardSub>Devices currently signed into your account</CardSub>
                  </CardHeader>
                  <CardBody className="p-0">
                    <Table>
                      <THead>
                        <TR className="hover:bg-transparent">
                          <TH>Device</TH>
                          <TH>Location</TH>
                          <TH>Last active</TH>
                          <TH className="text-right">Actions</TH>
                        </TR>
                      </THead>
                      <tbody>
                        {SESSIONS.map((s) => (
                          <TR key={s.id}>
                            <TD>
                              <div className="flex items-center gap-2.5">
                                <s.icon className="w-4 h-4 text-ink-500" />
                                <span className="font-medium text-ink-900 dark:text-ink-100">{s.device}</span>
                                {s.current && <Badge tone="brand">Current</Badge>}
                              </div>
                            </TD>
                            <TD className="text-ink-600 dark:text-ink-300">{s.location}</TD>
                            <TD className="text-ink-500 dark:text-ink-400">{s.lastActive}</TD>
                            <TD className="text-right">
                              <Button variant="outline" size="sm" disabled={s.current}>
                                Revoke
                              </Button>
                            </TD>
                          </TR>
                        ))}
                      </tbody>
                    </Table>
                    <div className="p-4 border-t border-ink-100 dark:border-white/5 flex justify-end">
                      <Button variant="outline" className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-700/50 dark:text-rose-400 dark:hover:bg-rose-900/20">
                        <LogOut className="w-3.5 h-3.5" />
                        Sign out all devices
                      </Button>
                    </div>
                  </CardBody>
                </Card>
              </div>
            )}

            {tab === "Billing" && (
              <div className="space-y-4">
                <Card className="relative overflow-hidden brand-gradient text-white">
                  <div className="absolute -top-12 -right-10 w-56 h-56 rounded-full bg-white/10 blur-3xl" />
                  <CardBody className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <Badge tone="brand" className="bg-white/15 text-white ring-white/20">PRO TRIAL</Badge>
                      <div className="mt-3 text-2xl font-bold">Codlinx BD Pro</div>
                      <p className="text-sm text-white/80 mt-1">14-day trial · ends in 9 days</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20">Manage plan</Button>
                      <Button className="bg-white text-brand-800 hover:bg-white/90">Upgrade now</Button>
                    </div>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Usage</CardTitle>
                    <CardSub>This billing cycle</CardSub>
                  </CardHeader>
                  <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <div className="text-xs font-medium text-ink-500 dark:text-ink-400 mb-1">Applications logged</div>
                      <div className="text-2xl font-bold text-ink-900 dark:text-ink-100">1,280 / 5,000</div>
                      <Progress value={26} tone="brand" className="mt-2" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-ink-500 dark:text-ink-400 mb-1">Team members</div>
                      <div className="text-2xl font-bold text-ink-900 dark:text-ink-100">{TEAM.length} / 25</div>
                      <Progress value={(TEAM.length / 25) * 100} tone="success" className="mt-2" />
                    </div>
                    <div>
                      <div className="text-xs font-medium text-ink-500 dark:text-ink-400 mb-1">Storage</div>
                      <div className="text-2xl font-bold text-ink-900 dark:text-ink-100">2.4 / 50 GB</div>
                      <Progress value={5} tone="warn" className="mt-2" />
                    </div>
                  </CardBody>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Compare plans</CardTitle>
                    <CardSub>Pick what fits your team's scale</CardSub>
                  </CardHeader>
                  <CardBody className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      { name: "Starter", price: "$29", desc: "For solo BDs and small teams.", features: ["Up to 3 members", "1,000 apps/month", "5 GB storage", "Email support"], cta: "Downgrade", active: false },
                      { name: "Pro", price: "$99", desc: "Best for growing BD teams.", features: ["Up to 25 members", "5,000 apps/month", "50 GB storage", "Priority support", "Advanced analytics"], cta: "Current plan", active: true },
                      { name: "Enterprise", price: "Custom", desc: "Tailored for large orgs.", features: ["Unlimited members", "Unlimited apps", "Unlimited storage", "Dedicated CSM", "SSO & SAML", "Custom integrations"], cta: "Contact sales", active: false },
                    ].map((p) => (
                      <div
                        key={p.name}
                        className={cn(
                          "rounded-xl border p-5 flex flex-col gap-3",
                          p.active
                            ? "border-brand-500 bg-brand-50/40 dark:border-brand-600/50 dark:bg-brand-900/15"
                            : "border-ink-200 dark:border-white/10"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-bold text-ink-900 dark:text-ink-100">{p.name}</div>
                          {p.active && <Badge tone="brand">Current</Badge>}
                        </div>
                        <div className="text-3xl font-bold text-ink-900 dark:text-ink-100">
                          {p.price}
                          {p.price !== "Custom" && <span className="text-sm text-ink-500 font-normal">/mo</span>}
                        </div>
                        <p className="text-xs text-ink-600 dark:text-ink-300">{p.desc}</p>
                        <ul className="space-y-1.5 text-xs text-ink-600 dark:text-ink-300">
                          {p.features.map((f) => (
                            <li key={f} className="flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              {f}
                            </li>
                          ))}
                        </ul>
                        <Button variant={p.active ? "outline" : "primary"} className="mt-auto" disabled={p.active}>
                          {p.cta}
                        </Button>
                      </div>
                    ))}
                  </CardBody>
                </Card>
              </div>
            )}
          </div>
        </div>
      </MainLayout>
    </>
  );
}
