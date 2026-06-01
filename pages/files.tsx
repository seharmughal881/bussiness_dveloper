import { useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import {
  Upload,
  FileText,
  FileImage,
  File as FileIcon,
  StickyNote,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  X,
  HardDrive,
  LayoutGrid,
  List,
} from "lucide-react";
import { api } from "@/lib/api";
import { Input } from "@/components/ui/Input";
import { MainLayout } from "@/components/layout/MainLayout";
import {
  Card,
  CardHeader,
  CardBody,
  CardTitle,
  CardSub,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { Table, THead, TR, TH, TD } from "@/components/ui/Table";
import { cn, relativeTime } from "@/lib/utils";
import type { FileItem } from "@/lib/types";
import { useApi } from "@/lib/api";
import { useUI } from "@/components/ui-context/UIProvider";

const TYPE_ICONS: Record<FileItem["type"], React.ComponentType<{ className?: string }>> = {
  resume: FileText,
  cover_letter: FileText,
  screenshot: FileImage,
  offer_letter: FileIcon,
  note: StickyNote,
};

const TYPE_TONES: Record<FileItem["type"], string> = {
  resume: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  cover_letter: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
  screenshot: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  offer_letter: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  note: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
};

const TYPE_LABEL: Record<FileItem["type"], string> = {
  resume: "Resume",
  cover_letter: "Cover letter",
  screenshot: "Screenshot",
  offer_letter: "Offer letter",
  note: "Note",
};

type Filter = "All" | FileItem["type"];

const FILTERS: { key: Filter; label: string }[] = [
  { key: "All", label: "All" },
  { key: "resume", label: "Resumes" },
  { key: "cover_letter", label: "Cover Letters" },
  { key: "screenshot", label: "Screenshots" },
  { key: "offer_letter", label: "Offer Letters" },
  { key: "note", label: "Notes" },
];

function parseSize(s: string) {
  const m = s.match(/([\d.]+)\s*(KB|MB|GB)/i);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  const u = m[2].toUpperCase();
  return u === "KB" ? n / 1024 : u === "MB" ? n : n * 1024;
}

interface FilesListResponse {
  data: FileItem[];
  count?: number;
}

// Read a File into a base64-encoded string (no `data:…;base64,` prefix). The
// reader returns a data URL, and the API expects just the payload.
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const result = r.result;
      if (typeof result !== "string") return reject(new Error("Unexpected reader result"));
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    r.onerror = () => reject(r.error ?? new Error("File read failed"));
    r.readAsDataURL(file);
  });
}

// Infer the FileItem `type` from the upload's extension. Falls back to "note"
// for anything we don't recognize so the user always gets *some* category.
function inferFileType(name: string): FileItem["type"] {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)) return "screenshot";
  if (["pdf", "doc", "docx"].includes(ext)) {
    // Pdfs default to resume — that's the most common dev workflow. Users can
    // edit the file's type later via the metadata PATCH endpoint.
    return "resume";
  }
  return "note";
}

export default function FilesPage() {
  const { filesVersion, bumpFiles, pushToast, profilesCache } = useUI();
  const [filter, setFilter] = useState<Filter>("All");
  const [typeSelect, setTypeSelect] = useState("All types");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [uploading, setUploading] = useState(false);
  const [editingFile, setEditingFile] = useState<FileItem | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDeleteFile = async (file: FileItem) => {
    if (!window.confirm(`Delete file "${file.name}"?`)) return;
    try {
      await api.files.delete(file.id);
      pushToast({ title: "File deleted", tone: "info" });
      bumpFiles();
    } catch (err) {
      pushToast({
        title: "Delete failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    }
  };

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file
    if (!file) return;
    setUploading(true);
    try {
      const contentBase64 = await fileToBase64(file);
      const r = await fetch("/api/files/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          type: inferFileType(file.name),
          contentBase64,
        }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        pushToast({
          title: "Upload failed",
          body: body.error ?? `Request failed (${r.status})`,
          tone: "danger",
        });
        return;
      }
      pushToast({ title: "Uploaded", body: file.name, tone: "success" });
      bumpFiles();
    } catch (err) {
      pushToast({
        title: "Upload failed",
        body: err instanceof Error ? err.message : "Unknown error",
        tone: "danger",
      });
    } finally {
      setUploading(false);
    }
  };

  const { data, loading, error } = useApi<FilesListResponse>(
    "/api/files?pageSize=200",
    [filesVersion],
  );
  const files = useMemo<FileItem[]>(() => data?.data ?? [], [data]);

  const filtered = useMemo(() => {
    if (filter === "All") return files;
    return files.filter((f) => f.type === filter);
  }, [files, filter]);

  const totalMb = useMemo(() => {
    return files.reduce((s, f) => s + parseSize(f.size), 0).toFixed(1);
  }, [files]);

  const byType = useMemo(() => {
    const map: Record<string, number> = {};
    files.forEach((f) => {
      map[f.type] = (map[f.type] ?? 0) + 1;
    });
    const colors: Record<string, string> = {
      resume: "#0ea5e9",
      cover_letter: "#8b5cf6",
      screenshot: "#f59e0b",
      offer_letter: "#f43f5e",
      note: "#10b981",
    };
    const total = files.length || 1;
    return Object.entries(map).map(([t, n]) => ({
      type: t as FileItem["type"],
      count: n,
      pct: Math.round((n / total) * 100),
      color: colors[t],
    }));
  }, [files]);

  const uploaders = useMemo(
    () => Array.from(new Set(files.map((f) => f.uploadedBy))),
    [files]
  );

  return (
    <>
      <Head>
        <title>Files · Codlinx BD</title>
      </Head>
      <MainLayout
        title="Files"
        subtitle="Resumes, cover letters, screenshots, offer letters"
        actions={
          <div className="flex items-center gap-2">
            <Select value={typeSelect} onChange={(e) => setTypeSelect(e.target.value)}>
              <option>All types</option>
              <option>Resumes</option>
              <option>Cover Letters</option>
              <option>Screenshots</option>
              <option>Offer Letters</option>
              <option>Notes</option>
            </Select>
            <Button size="sm" onClick={handleUploadClick} disabled={uploading}>
              <Upload className="w-3.5 h-3.5" />
              {uploading ? "Uploading…" : "Upload"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              hidden
              onChange={handleFileChange}
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.webp,.txt,.md"
            />
          </div>
        }
      >
        <div className="space-y-6">
          {/* Storage summary */}
          <Card>
            <CardBody className="grid grid-cols-1 lg:grid-cols-[1fr_2fr_auto] gap-6 items-center">
              <div className="flex items-center gap-4">
                <div className="rounded-xl p-3 brand-gradient text-white">
                  <HardDrive className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-ink-900 dark:text-ink-100">{files.length} files</div>
                  <div className="text-xs text-ink-500 dark:text-ink-400 mt-0.5">{totalMb} MB total · 5 GB available</div>
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-ink-500 dark:text-ink-400 mb-2">Breakdown by type</div>
                <div className="h-3 w-full rounded-full overflow-hidden flex bg-ink-100 dark:bg-white/10">
                  {byType.map((b) => (
                    <div key={b.type} style={{ width: `${b.pct}%`, background: b.color }} />
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs">
                  {byType.map((b) => (
                    <span key={b.type} className="inline-flex items-center gap-1.5 text-ink-600 dark:text-ink-300">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: b.color }} />
                      {TYPE_LABEL[b.type]} · {b.count}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex flex-col items-start lg:items-end gap-2">
                <div className="text-xs font-medium text-ink-500 dark:text-ink-400">Top uploaders</div>
                <AvatarStack names={uploaders} size={28} />
              </div>
            </CardBody>
          </Card>

          {/* Filter chips + layout toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={cn(
                    "h-8 px-3 rounded-full text-xs font-medium transition-colors",
                    filter === f.key
                      ? "bg-brand-700 text-white"
                      : "bg-white dark:bg-white/5 border border-ink-200 dark:border-white/10 text-ink-600 dark:text-ink-300 hover:bg-ink-50 dark:hover:bg-white/10"
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center rounded-lg border border-ink-200 dark:border-white/10 p-0.5">
              <button
                onClick={() => setLayout("grid")}
                className={cn("h-7 w-7 inline-flex items-center justify-center rounded-md", layout === "grid" ? "bg-brand-700 text-white" : "text-ink-500 dark:text-ink-400")}
                aria-label="Grid"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setLayout("list")}
                className={cn("h-7 w-7 inline-flex items-center justify-center rounded-md", layout === "list" ? "bg-brand-700 text-white" : "text-ink-500 dark:text-ink-400")}
                aria-label="List"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Loading / error */}
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200">
              Failed to load files: {error}
            </div>
          ) : loading && files.length === 0 ? (
            <div className="rounded-xl border border-ink-200 bg-white px-4 py-3 text-sm text-ink-500 dark:border-white/10 dark:bg-white/5 dark:text-ink-400">
              Loading files…
            </div>
          ) : null}

          {/* File grid / list */}
          {layout === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.map((f) => {
                const Icon = TYPE_ICONS[f.type];
                const ext = f.name.split(".").pop()?.toUpperCase() ?? "";
                return (
                  <Card key={f.id} className="p-4 group flex flex-col gap-3 hover:shadow-[var(--shadow-pop)] transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className={cn("rounded-xl w-12 h-12 inline-flex items-center justify-center", TYPE_TONES[f.type])}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <Badge tone="neutral">{ext}</Badge>
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-ink-900 dark:text-ink-100 truncate">{f.name}</div>
                      {f.profile && (
                        <div className="mt-1">
                          <Badge tone="brand">{f.profile}</Badge>
                        </div>
                      )}
                    </div>
                    <div className="mt-auto pt-2 border-t border-ink-100 dark:border-white/5 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
                        <Avatar name={f.uploadedBy} size={20} />
                        <span className="truncate">{f.size} · {relativeTime(f.uploadedAt)}</span>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <a
                          href={`/api/files/${f.id}/download`}
                          download={f.name}
                          aria-label="Download"
                          className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/5"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={`/api/files/${f.id}/download`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open"
                          className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Edit file"
                          onClick={() => setEditingFile(f)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete file"
                          onClick={() => handleDeleteFile(f)}
                          className="hover:text-rose-600 dark:hover:text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardBody className="p-0">
                <Table>
                  <THead>
                    <TR className="hover:bg-transparent">
                      <TH>Name</TH>
                      <TH>Type</TH>
                      <TH>Profile</TH>
                      <TH>Size</TH>
                      <TH>Uploaded by</TH>
                      <TH>Uploaded</TH>
                      <TH className="text-right">Actions</TH>
                    </TR>
                  </THead>
                  <tbody>
                    {filtered.map((f) => {
                      const Icon = TYPE_ICONS[f.type];
                      return (
                        <TR key={f.id}>
                          <TD>
                            <div className="flex items-center gap-2.5">
                              <span className={cn("inline-flex w-8 h-8 items-center justify-center rounded-md", TYPE_TONES[f.type])}>
                                <Icon className="w-4 h-4" />
                              </span>
                              <span className="font-medium text-ink-900 dark:text-ink-100 truncate">{f.name}</span>
                            </div>
                          </TD>
                          <TD><Badge tone="neutral">{TYPE_LABEL[f.type]}</Badge></TD>
                          <TD className="text-ink-600 dark:text-ink-300">{f.profile ?? "—"}</TD>
                          <TD className="text-ink-600 dark:text-ink-300">{f.size}</TD>
                          <TD>
                            <div className="inline-flex items-center gap-2">
                              <Avatar name={f.uploadedBy} size={24} />
                              <span className="text-xs text-ink-600 dark:text-ink-300">{f.uploadedBy}</span>
                            </div>
                          </TD>
                          <TD className="text-ink-600 dark:text-ink-300">{relativeTime(f.uploadedAt)}</TD>
                          <TD className="text-right">
                            <div className="inline-flex items-center gap-1">
                              <a
                                href={`/api/files/${f.id}/download`}
                                download={f.name}
                                aria-label="Download"
                                className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/5"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                              <a
                                href={`/api/files/${f.id}/download`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Open"
                                className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-ink-700 hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-white/5"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <Button variant="ghost" size="icon" aria-label="Edit file" onClick={() => setEditingFile(f)}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Delete file"
                                onClick={() => handleDeleteFile(f)}
                                className="hover:text-rose-600 dark:hover:text-rose-300"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </TD>
                        </TR>
                      );
                    })}
                  </tbody>
                </Table>
              </CardBody>
            </Card>
          )}

          {/* Recent uploads */}
          <Card>
            <CardHeader>
              <CardTitle>Recent uploads</CardTitle>
              <CardSub>Last 30 days · most recent first</CardSub>
            </CardHeader>
            <CardBody className="p-0">
              <Table>
                <THead>
                  <TR className="hover:bg-transparent">
                    <TH>Name</TH>
                    <TH>Type</TH>
                    <TH>Profile</TH>
                    <TH>Size</TH>
                    <TH>Uploaded by</TH>
                    <TH className="text-right">When</TH>
                  </TR>
                </THead>
                <tbody>
                  {[...files].sort((a, b) => +new Date(b.uploadedAt) - +new Date(a.uploadedAt)).slice(0, 6).map((f) => (
                    <TR key={f.id}>
                      <TD className="font-medium text-ink-900 dark:text-ink-100">{f.name}</TD>
                      <TD><Badge tone="neutral">{TYPE_LABEL[f.type]}</Badge></TD>
                      <TD className="text-ink-600 dark:text-ink-300">{f.profile ?? "—"}</TD>
                      <TD className="text-ink-600 dark:text-ink-300">{f.size}</TD>
                      <TD>
                        <div className="inline-flex items-center gap-2">
                          <Avatar name={f.uploadedBy} size={24} />
                          <span className="text-xs text-ink-600 dark:text-ink-300">{f.uploadedBy}</span>
                        </div>
                      </TD>
                      <TD className="text-right text-ink-500 dark:text-ink-400">{relativeTime(f.uploadedAt)}</TD>
                    </TR>
                  ))}
                </tbody>
              </Table>
            </CardBody>
          </Card>
        </div>
      </MainLayout>
      <EditFileModal
        file={editingFile}
        onClose={() => setEditingFile(null)}
        onSaved={() => {
          setEditingFile(null);
          bumpFiles();
        }}
        profiles={profilesCache}
      />
    </>
  );
}

// --- File-metadata edit modal ---------------------------------------------
// Lightweight inline modal — picked over CreateModal because metadata edit is
// only fields-and-save (no enum mapping, no file ingest). Lives alongside the
// page rather than `components/modals` to keep its render coupled to the page
// that owns `editingFile` state.
function EditFileModal({
  file,
  onClose,
  onSaved,
  profiles,
}: {
  file: FileItem | null;
  onClose: () => void;
  onSaved: () => void;
  profiles: { id: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<FileItem["type"]>("note");
  const [profileId, setProfileId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Hydrate the form whenever a new file opens. `file.profile` is the joined
  // name string from the API; map it back to a profileId for the select.
  const currentId = file?.id ?? null;
  useEffect(() => {
    if (!file) return;
    setName(file.name);
    setType(file.type);
    const match = profiles.find((p) => p.name === file.profile);
    setProfileId(match?.id ?? "");
    setError(null);
    // We only want this on file change, not on every profiles update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  if (!file) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    setSubmitting(true);
    try {
      await api.files.update(file.id, {
        name: name.trim(),
        type,
        // Empty string means "no profile" → API treats null as disconnect.
        profileId: profileId || null,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSubmitting(false);
    }
  };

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
        className="fixed inset-0 z-50 flex items-start justify-center p-4 sm:p-8 overflow-y-auto pointer-events-none"
      >
        <div className="relative w-full max-w-md rounded-2xl shadow-[var(--shadow-pop)] bg-white dark:bg-[var(--color-bg-elev)] border border-ink-200 dark:border-white/10 overflow-hidden mt-12 pointer-events-auto">
          <div className="flex items-center justify-between px-5 py-3 border-b border-ink-100 dark:border-white/5">
            <div className="text-base font-semibold text-ink-900 dark:text-ink-100">
              Edit file
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <form onSubmit={handleSave}>
            <div className="p-5 space-y-3">
              {error && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900 dark:border-rose-800/50 dark:bg-rose-900/20 dark:text-rose-200">
                  {error}
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                  Name
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                  Type
                </label>
                <Select
                  className="w-full"
                  value={type}
                  onChange={(e) => setType(e.target.value as FileItem["type"])}
                >
                  <option value="resume">Resume</option>
                  <option value="cover_letter">Cover letter</option>
                  <option value="screenshot">Screenshot</option>
                  <option value="offer_letter">Offer letter</option>
                  <option value="note">Note</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-ink-600 dark:text-ink-300 mb-1 block">
                  Profile (optional)
                </label>
                <Select
                  className="w-full"
                  value={profileId}
                  onChange={(e) => setProfileId(e.target.value)}
                >
                  <option value="">— Unlinked —</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-ink-100 dark:border-white/5 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? "Saving…" : "Save"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}


