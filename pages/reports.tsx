import { useState } from "react";
import Head from "next/head";
import {
  FileText,
  FileSpreadsheet,
  FileType,
  Download,
  Mail,
  Trash2,
  CalendarClock,
  Calendar,
  BarChart3,
  PieChart,
  Sparkles,
  Play,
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
import { PROFILES, TEAM } from "@/lib/mock";
import { cn } from "@/lib/utils";

interface SavedReport {
  id: string;
  name: string;
  type: "Daily" | "Weekly" | "Monthly" | "Custom";
  range: string;
  by: string;
  createdAt: string;
  format: "CSV" | "Excel" | "PDF";
}

const SAVED: SavedReport[] = [
  { id: "r1", name: "BD Performance — Week 21", type: "Weekly", range: "May 19 – May 25", by: "Adnan Mirza", createdAt: "2 hours ago", format: "PDF" },
  { id: "r2", name: "Daily Standup — May 25", type: "Daily", range: "May 25, 2026", by: "Sarah Khan", createdAt: "1 day ago", format: "CSV" },
  { id: "r3", name: "Monthly Executive Summary — April", type: "Monthly", range: "Apr 1 – Apr 30", by: "Adnan Mirza", createdAt: "3 days ago", format: "PDF" },
  { id: "r4", name: "Portal Performance Snapshot", type: "Custom", range: "Q1 2026", by: "Hamza Tariq", createdAt: "6 days ago", format: "Excel" },
  { id: "r5", name: "Profile Conversion Deep-Dive", type: "Custom", range: "Last 90 days", by: "Ayesha Noor", createdAt: "10 days ago", format: "PDF" },
  { id: "r6", name: "Lead Pipeline Audit", type: "Weekly", range: "May 12 – May 18", by: "Bilal Ahmed", createdAt: "13 days ago", format: "Excel" },
];

const FORMAT_TONES = {
  CSV: "info" as const,
  Excel: "success" as const,
  PDF: "danger" as const,
};

const FORMAT_ICONS = {
  CSV: FileText,
  Excel: FileSpreadsheet,
  PDF: FileType,
};

export default function ReportsPage() {
  const [reportType, setReportType] = useState("Weekly Performance");

  return (
    <>
      <Head>
        <title>Reports · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Reports"
        subtitle="Daily, weekly, monthly performance reports — export as CSV, Excel, PDF"
        actions={
          <div className="flex items-center gap-2">
            <Select value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <option>Weekly Performance</option>
              <option>Daily Standup</option>
              <option>Monthly Executive</option>
              <option>Custom</option>
            </Select>
            <Button variant="outline" size="sm">
              <CalendarClock className="w-3.5 h-3.5" />
              Schedule
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Report builder */}
          <Card>
            <CardHeader>
              <CardTitle>Report builder</CardTitle>
              <CardSub>Configure parameters and generate a one-off report</CardSub>
            </CardHeader>
            <CardBody>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                <div>
                  <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Report type</label>
                  <Select className="w-full">
                    <option>Daily</option>
                    <option>Weekly</option>
                    <option>Monthly</option>
                    <option>Custom</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">From</label>
                  <Input type="date" defaultValue="2026-05-19" />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">To</label>
                  <Input type="date" defaultValue="2026-05-26" />
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Team</label>
                  <Select className="w-full">
                    <option>All teams</option>
                    <option>BD - US</option>
                    <option>BD - EU</option>
                    <option>BD - APAC</option>
                    <option>BD Leadership</option>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-medium text-ink-500 dark:text-ink-400 block mb-1.5">Profile</label>
                  <Select className="w-full">
                    <option>All profiles</option>
                    {PROFILES.map((p) => (
                      <option key={p.id}>{p.name}</option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="mt-5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
                  <Sparkles className="w-4 h-4 text-brand-600" />
                  Includes 28 metrics across applications, leads, interviews, and team activity.
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="md">Save preset</Button>
                  <Button size="md">
                    <Play className="w-3.5 h-3.5" />
                    Generate Report
                  </Button>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Quick reports */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: "Daily Standup Report", desc: "Yesterday's apps, leads, interviews — formatted for daily syncs.", icon: Calendar, accent: "from-brand-700 to-brand-900 text-brand-100", last: "Generated 2 hours ago" },
              { title: "Weekly Team Performance", desc: "Per-BD member breakdown of activity, conversions, and trend.", icon: BarChart3, accent: "from-violet-600 to-violet-800 text-violet-100", last: "Generated 4 days ago" },
              { title: "Monthly Executive Summary", desc: "Top-level wins, pipeline health, and revenue forecasts.", icon: PieChart, accent: "from-amber-500 to-amber-700 text-amber-50", last: "Generated 14 days ago" },
            ].map((q) => (
              <Card key={q.title} className="p-5 flex flex-col gap-4 hover:shadow-[var(--shadow-pop)] transition-shadow">
                <div className={cn("rounded-xl w-12 h-12 inline-flex items-center justify-center bg-gradient-to-br shadow-sm", q.accent)}>
                  <q.icon className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-sm font-bold text-ink-900 dark:text-ink-100">{q.title}</div>
                  <p className="mt-1 text-xs text-ink-600 dark:text-ink-300 leading-relaxed">{q.desc}</p>
                </div>
                <div className="mt-auto flex items-center justify-between">
                  <span className="text-xs text-ink-500 dark:text-ink-400">{q.last}</span>
                  <Button size="sm">
                    Generate now
                    <Play className="w-3 h-3" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Saved reports */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <div>
                <CardTitle>Saved reports</CardTitle>
                <CardSub>Previously generated reports — download, email, or delete</CardSub>
              </div>
              <Badge tone="brand">{SAVED.length} reports</Badge>
            </CardHeader>
            <CardBody className="p-0">
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Report</TH>
                    <TH>Type</TH>
                    <TH>Date range</TH>
                    <TH>Generated by</TH>
                    <TH>Created</TH>
                    <TH>Format</TH>
                    <TH className="text-right">Actions</TH>
                  </TR>
                </THead>
                <tbody>
                  {SAVED.map((r) => {
                    const FmtIcon = FORMAT_ICONS[r.format];
                    return (
                      <TR key={r.id}>
                        <TD className="font-medium text-ink-900 dark:text-ink-100">{r.name}</TD>
                        <TD><Badge tone="neutral">{r.type}</Badge></TD>
                        <TD className="text-ink-600 dark:text-ink-300">{r.range}</TD>
                        <TD>
                          <div className="inline-flex items-center gap-2">
                            <Avatar name={r.by} size={24} />
                            <span className="text-xs">{r.by}</span>
                          </div>
                        </TD>
                        <TD className="text-ink-500 dark:text-ink-400">{r.createdAt}</TD>
                        <TD>
                          <Badge tone={FORMAT_TONES[r.format]}>
                            <FmtIcon className="w-3 h-3" />
                            {r.format}
                          </Badge>
                        </TD>
                        <TD className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button variant="ghost" size="icon" aria-label="Download"><Download className="w-3.5 h-3.5" /></Button>
                            <Button variant="ghost" size="icon" aria-label="Email"><Mail className="w-3.5 h-3.5" /></Button>
                            <Button variant="ghost" size="icon" aria-label="Delete"><Trash2 className="w-3.5 h-3.5" /></Button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </tbody>
              </Table>
            </CardBody>
          </Card>

          {/* Export formats */}
          <Card>
            <CardHeader>
              <CardTitle>Available export formats</CardTitle>
              <CardSub>Choose the right format for the audience</CardSub>
            </CardHeader>
            <CardBody>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-ink-200 dark:border-white/10 p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="rounded-lg w-10 h-10 inline-flex items-center justify-center bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300">
                      <FileText className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-ink-900 dark:text-ink-100">CSV</div>
                      <Badge tone="info">Raw data</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-ink-600 dark:text-ink-300 leading-relaxed">
                    Flat tabular data — perfect for downstream analysis in Excel, Google Sheets, or BI tools.
                  </p>
                  <ul className="mt-3 text-xs text-ink-500 dark:text-ink-400 space-y-1 list-disc list-inside">
                    <li>All raw rows, no summary</li>
                    <li>UTF-8 encoded</li>
                    <li>One file per dataset</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-ink-200 dark:border-white/10 p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="rounded-lg w-10 h-10 inline-flex items-center justify-center bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                      <FileSpreadsheet className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-ink-900 dark:text-ink-100">Excel</div>
                      <Badge tone="success">Sheets &amp; charts</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-ink-600 dark:text-ink-300 leading-relaxed">
                    Multi-sheet workbook with embedded charts, formulas, and pivot-ready data.
                  </p>
                  <ul className="mt-3 text-xs text-ink-500 dark:text-ink-400 space-y-1 list-disc list-inside">
                    <li>Summary, raw, and trend sheets</li>
                    <li>Conditional formatting</li>
                    <li>Embedded charts</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-ink-200 dark:border-white/10 p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="rounded-lg w-10 h-10 inline-flex items-center justify-center bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                      <FileType className="w-5 h-5" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-ink-900 dark:text-ink-100">PDF</div>
                      <Badge tone="danger">Presentation</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-ink-600 dark:text-ink-300 leading-relaxed">
                    Branded, presentation-ready document — share with stakeholders directly.
                  </p>
                  <ul className="mt-3 text-xs text-ink-500 dark:text-ink-400 space-y-1 list-disc list-inside">
                    <li>Cover page, exec summary</li>
                    <li>Codlinx BD branded</li>
                    <li>Print-ready</li>
                  </ul>
                </div>
              </div>
              <div className="mt-4 text-[11px] text-ink-500 dark:text-ink-400">
                Generated for {TEAM[0].name} · {TEAM.length} team members in this workspace.
              </div>
            </CardBody>
          </Card>
        </div>
      </MainLayout>
    </>
  );
}
