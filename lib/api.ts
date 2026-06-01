import { useEffect, useState, useRef, useCallback } from "react";
import type {
  Application,
  Lead,
  Interview,
  Profile,
  Goal,
  ActivityLog,
  NotificationItem,
  CommLog,
  FileItem,
  User,
} from "./types";

const API = "/api";

type FetchState<T> = { data: T | null; loading: boolean; error: string | null };

function toQuery(params?: Record<string, string | number | boolean | undefined>) {
  if (!params) return "";
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

async function getJSON<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { "Content-Type": "application/json" } });
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  return (await r.json()) as T;
}

async function sendJSON<T>(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown,
): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) {
    let detail = `${r.status} ${r.statusText}`;
    try {
      const j = (await r.json()) as { error?: string };
      if (j?.error) detail = j.error;
    } catch {}
    throw new Error(detail);
  }
  return (await r.json()) as T;
}

async function patchJSON<T>(url: string, body: unknown): Promise<T> {
  return sendJSON<T>(url, "PATCH", body);
}

export function useApi<T>(url: string | null, deps: ReadonlyArray<unknown> = []) {
  const [state, setState] = useState<FetchState<T>>({ data: null, loading: !!url, error: null });
  const aliveRef = useRef(true);

  const refetch = useCallback(async () => {
    if (!url) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await getJSON<T>(url);
      if (aliveRef.current) setState({ data, loading: false, error: null });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Request failed";
      if (aliveRef.current) setState({ data: null, loading: false, error: msg });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);

  useEffect(() => {
    aliveRef.current = true;
    refetch();
    return () => {
      aliveRef.current = false;
    };
  }, [refetch]);

  return { ...state, refetch };
}

interface Paged<T> { data: T[]; count: number; page?: number; pageSize?: number }
interface Single<T> { data: T }

export const api = {
  profiles: {
    list: (params?: { q?: string; status?: string; nationality?: string }) =>
      getJSON<Paged<Profile>>(`${API}/profiles${toQuery(params)}`),
    get: (id: string) => getJSON<Single<Profile>>(`${API}/profiles?id=${encodeURIComponent(id)}`),
    update: (id: string, patch: Partial<Profile>) =>
      patchJSON<Single<Profile>>(`${API}/profiles?id=${encodeURIComponent(id)}`, patch),
    delete: (id: string) =>
      sendJSON<{ ok: true }>(`${API}/profiles?id=${encodeURIComponent(id)}`, "DELETE"),
  },
  applications: {
    list: (params?: { q?: string; profileId?: string; status?: string; portal?: string; workMode?: string; page?: number; pageSize?: number }) =>
      getJSON<Paged<Application>>(`${API}/applications${toQuery(params)}`),
    get: (id: string) => getJSON<Single<Application>>(`${API}/applications?id=${encodeURIComponent(id)}`),
    update: (id: string, patch: Partial<Application>) =>
      patchJSON<Single<Application>>(`${API}/applications?id=${encodeURIComponent(id)}`, patch),
    delete: (id: string) =>
      sendJSON<{ ok: true }>(`${API}/applications?id=${encodeURIComponent(id)}`, "DELETE"),
  },
  leads: {
    list: (params?: { q?: string; stage?: string; priority?: string; profileId?: string; page?: number; pageSize?: number }) =>
      getJSON<Paged<Lead> & { totalValue: number; byStage: Record<string, number> }>(`${API}/leads${toQuery(params)}`),
    get: (id: string) => getJSON<Single<Lead>>(`${API}/leads?id=${encodeURIComponent(id)}`),
    create: (body: Partial<Lead> & { company: string; contactName: string; contactEmail: string; profileId: string }) =>
      sendJSON<Single<Lead>>(`${API}/leads`, "POST", body),
    update: (id: string, patch: Partial<Lead>) =>
      patchJSON<Single<Lead>>(`${API}/leads?id=${encodeURIComponent(id)}`, patch),
    delete: (id: string) =>
      sendJSON<{ ok: true }>(`${API}/leads?id=${encodeURIComponent(id)}`, "DELETE"),
  },
  interviews: {
    list: (params?: { developer?: string; status?: string; type?: string; from?: string; to?: string; profileName?: string }) =>
      getJSON<Paged<Interview> & { googleSync?: boolean }>(`${API}/interviews${toQuery(params)}`),
    get: (id: string) => getJSON<Single<Interview>>(`${API}/interviews?id=${encodeURIComponent(id)}`),
    create: (body: Partial<Interview> & { title: string; start: string; end: string; timezone: string }) =>
      sendJSON<Single<Interview> & { stubLink?: boolean }>(`${API}/interviews`, "POST", body),
    update: (id: string, patch: Partial<Interview>) =>
      sendJSON<Single<Interview>>(`${API}/interviews?id=${encodeURIComponent(id)}`, "PATCH", patch),
    delete: (id: string) =>
      sendJSON<{ ok: true }>(`${API}/interviews?id=${encodeURIComponent(id)}`, "DELETE"),
    syncGoogle: () =>
      sendJSON<{ enabled: boolean; pulled: number; pushed: number; skipped: number; errors: string[]; ranAt: string }>(`${API}/calendar-sync`, "POST"),
    syncStatus: () =>
      getJSON<{
        enabled: boolean;
        watch: {
          id: string;
          calendarId: string;
          expiration: string;
          hasSyncToken: boolean;
          createdAt: string;
        } | null;
      }>(`${API}/calendar-sync`),
    subscribeWatch: () =>
      sendJSON<{
        ok: true;
        watch: { id: string; calendarId: string; expiration: string };
      }>(`${API}/calendar-sync?action=subscribe`, "POST"),
    unsubscribeWatch: () =>
      sendJSON<{ ok: true; stopped: boolean }>(
        `${API}/calendar-sync?action=unsubscribe`,
        "POST",
      ),
  },
  goals: {
    list: (params?: { status?: string; period?: string; owner?: string }) =>
      getJSON<{ data: Goal[]; summary: { total: number; onTrack: number; atRisk: number; behind: number; completed: number } }>(`${API}/goals${toQuery(params)}`),
    delete: (id: string) =>
      sendJSON<{ ok: true }>(`${API}/goals?id=${encodeURIComponent(id)}`, "DELETE"),
  },
  activity: {
    list: (params?: { user?: string; type?: string; limit?: number }) =>
      getJSON<Paged<ActivityLog>>(`${API}/activity${toQuery(params)}`),
  },
  notifications: {
    list: (params?: { unread?: boolean; type?: string }) =>
      getJSON<Paged<NotificationItem> & { unreadCount: number }>(`${API}/notifications${toQuery(params)}`),
  },
  comms: {
    list: (params?: { leadId?: string; channel?: string; direction?: string }) =>
      getJSON<Paged<CommLog>>(`${API}/comms${toQuery(params)}`),
  },
  files: {
    list: (params?: { type?: string; profile?: string; q?: string; page?: number; pageSize?: number }) =>
      getJSON<Paged<FileItem>>(`${API}/files${toQuery(params)}`),
    create: (body: Partial<FileItem> & { name: string; type: FileItem["type"]; profileId?: string; uploadedById?: string; url?: string; sizeBytes?: number }) =>
      sendJSON<Single<FileItem>>(`${API}/files`, "POST", body),
    update: (id: string, patch: Partial<FileItem> & { profileId?: string | null; uploadedById?: string | null; url?: string | null; sizeBytes?: number | null }) =>
      patchJSON<Single<FileItem>>(`${API}/files?id=${encodeURIComponent(id)}`, patch),
    delete: (id: string) =>
      sendJSON<{ ok: true }>(`${API}/files?id=${encodeURIComponent(id)}`, "DELETE"),
  },
  team: {
    list: (params?: { role?: string }) =>
      getJSON<Paged<User>>(`${API}/team${toQuery(params)}`),
    me: () => getJSON<Single<User>>(`${API}/team?me=true`),
  },
  dashboard: {
    stats: () =>
      getJSON<{
        kpis: {
          totalApps: number;
          responseRate: number;
          interviews: number;
          offers: number;
          totalLeads: number;
          leadValue: number;
          winRate: number;
          upcomingInterviews: number;
          teamSize: number;
        };
        appsPerDay: { day: string; apps: number; leads: number }[];
        funnel: { stage: string; value: number }[];
        portalPerf: { portal: string; apps: number; response: number }[];
      }>(`${API}/dashboard-stats`),
  },
};
