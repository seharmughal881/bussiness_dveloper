import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Application, ApplicationStatus, Interview, Lead, Profile, User } from "@/lib/types";
import { api, useApi } from "@/lib/api";
import { ApplicationDrawer } from "@/components/drawers/ApplicationDrawer";
import { LeadDrawer } from "@/components/drawers/LeadDrawer";
import { ProfileDrawer } from "@/components/drawers/ProfileDrawer";
import { InterviewDrawer } from "@/components/drawers/InterviewDrawer";
import { CommandPalette } from "@/components/CommandPalette";
import {
  CreateModal,
  type CreateType,
  type CreatedPayload,
} from "@/components/modals/CreateModal";
import {
  ToastContainer,
  type ToastItem,
  type ToastTone,
} from "@/components/ui/Toast";

export type DrawerType = "application" | "lead" | "profile" | "interview";

interface UIContextValue {
  openDrawer: (type: DrawerType, id: string) => void;
  closeDrawer: () => void;
  openCreate: (type: CreateType) => void;
  closeCreate: () => void;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  pushToast: (toast: {
    title: string;
    body?: string;
    tone?: ToastTone;
  }) => void;
  // Cross-component refresh signal: pages subscribe to a per-resource counter
  // and refetch when it bumps. Keeps mutations decoupled from the lists that
  // need to display them.
  applicationsVersion: number;
  bumpApplications: () => void;
  profilesVersion: number;
  bumpProfiles: () => void;
  leadsVersion: number;
  bumpLeads: () => void;
  goalsVersion: number;
  bumpGoals: () => void;
  interviewsVersion: number;
  bumpInterviews: () => void;
  filesVersion: number;
  bumpFiles: () => void;
  // Read-mostly caches that forms and dropdowns share. Refetched whenever the
  // corresponding *Version counter bumps, so a newly-created profile or user
  // appears in the picker without a page refresh.
  profilesCache: Profile[];
  teamCache: User[];
}

const UIContext = createContext<UIContextValue | null>(null);

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) {
    throw new Error("useUI must be used inside <UIProvider>");
  }
  return ctx;
}

export function UIProvider({ children }: { children: ReactNode }) {
  // Drawer state
  const [drawer, setDrawer] = useState<{ type: DrawerType; id: string } | null>(
    null
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Create modal state
  const [createType, setCreateType] = useState<CreateType | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // Palette state
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  // Refresh signals
  const [applicationsVersion, setApplicationsVersion] = useState(0);
  const bumpApplications = useCallback(
    () => setApplicationsVersion((v) => v + 1),
    [],
  );
  const [profilesVersion, setProfilesVersion] = useState(0);
  const bumpProfiles = useCallback(() => setProfilesVersion((v) => v + 1), []);
  const [leadsVersion, setLeadsVersion] = useState(0);
  const bumpLeads = useCallback(() => setLeadsVersion((v) => v + 1), []);
  const [goalsVersion, setGoalsVersion] = useState(0);
  const bumpGoals = useCallback(() => setGoalsVersion((v) => v + 1), []);
  const [interviewsVersion, setInterviewsVersion] = useState(0);
  const bumpInterviews = useCallback(() => setInterviewsVersion((v) => v + 1), []);
  const [filesVersion, setFilesVersion] = useState(0);
  const bumpFiles = useCallback(() => setFilesVersion((v) => v + 1), []);

  // --- Shared read-mostly caches ------------------------------------------
  // One fetch per page load (re-fetched when the corresponding bump fires).
  // Forms read these instead of importing PROFILES/TEAM from lib/mock.
  const { data: profilesResp } = useApi<{ data: Profile[] }>(
    "/api/profiles?pageSize=200",
    [profilesVersion],
  );
  const profilesCache = useMemo<Profile[]>(() => profilesResp?.data ?? [], [profilesResp]);

  const { data: teamResp } = useApi<{ data: User[] }>("/api/team");
  const teamCache = useMemo<User[]>(() => teamResp?.data ?? [], [teamResp]);

  const openDrawer = useCallback((type: DrawerType, id: string) => {
    setDrawer({ type, id });
    setDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    // Clear data after slide-out finishes
    setTimeout(() => setDrawer(null), 220);
  }, []);

  const openCreate = useCallback((type: CreateType) => {
    setCreateType(type);
    setCreateOpen(true);
  }, []);

  const closeCreate = useCallback(() => {
    setCreateOpen(false);
    setTimeout(() => setCreateType(null), 220);
  }, []);

  const openCommandPalette = useCallback(() => setPaletteOpen(true), []);
  const closeCommandPalette = useCallback(() => setPaletteOpen(false), []);

  const pushToast = useCallback(
    ({
      title,
      body,
      tone,
    }: {
      title: string;
      body?: string;
      tone?: ToastTone;
    }) => {
      toastIdRef.current += 1;
      const id = `toast-${toastIdRef.current}`;
      const newToast: ToastItem = { id, title, body, tone };
      setToasts((prev) => [...prev, newToast]);
      // Auto-dismiss after 4s
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Global ⌘K / Ctrl+K to open palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Resolve drawer entity from the API, refetching whenever the resource
  // version counter bumps (e.g. after a Save). Drawers accept null while the
  // fetch is in flight; they render an empty-state fallback in that case.
  const drawerAppUrl =
    drawerOpen && drawer?.type === "application"
      ? `/api/applications?id=${encodeURIComponent(drawer.id)}`
      : null;
  const { data: drawerAppData } = useApi<{ data: Application }>(drawerAppUrl, [
    applicationsVersion,
  ]);
  const drawerApp: Application | null = useMemo(() => {
    if (drawer?.type !== "application") return null;
    const fresh = drawerAppData?.data;
    return fresh && fresh.id === drawer.id ? fresh : null;
  }, [drawer, drawerAppData]);

  const drawerLeadUrl =
    drawerOpen && drawer?.type === "lead"
      ? `/api/leads?id=${encodeURIComponent(drawer.id)}`
      : null;
  const { data: drawerLeadData } = useApi<{ data: Lead }>(drawerLeadUrl, [leadsVersion]);
  const drawerLead: Lead | null = useMemo(() => {
    if (drawer?.type !== "lead") return null;
    const fresh = drawerLeadData?.data;
    return fresh && fresh.id === drawer.id ? fresh : null;
  }, [drawer, drawerLeadData]);

  const drawerProfileUrl =
    drawerOpen && drawer?.type === "profile"
      ? `/api/profiles?id=${encodeURIComponent(drawer.id)}`
      : null;
  const { data: drawerProfileData } = useApi<{ data: Profile }>(drawerProfileUrl, [
    profilesVersion,
  ]);
  const drawerProfile: Profile | null = useMemo(() => {
    if (drawer?.type !== "profile") return null;
    const fresh = drawerProfileData?.data;
    return fresh && fresh.id === drawer.id ? fresh : null;
  }, [drawer, drawerProfileData]);

  const drawerInterviewUrl =
    drawerOpen && drawer?.type === "interview"
      ? `/api/interviews?id=${encodeURIComponent(drawer.id)}`
      : null;
  const { data: drawerInterviewData } = useApi<{ data: Interview }>(drawerInterviewUrl, [
    interviewsVersion,
  ]);
  const drawerInterview: Interview | null = useMemo(() => {
    if (drawer?.type !== "interview") return null;
    const fresh = drawerInterviewData?.data;
    return fresh && fresh.id === drawer.id ? fresh : null;
  }, [drawer, drawerInterviewData]);

  const value: UIContextValue = {
    openDrawer,
    closeDrawer,
    openCreate,
    closeCreate,
    openCommandPalette,
    closeCommandPalette,
    pushToast,
    applicationsVersion,
    bumpApplications,
    profilesVersion,
    bumpProfiles,
    leadsVersion,
    bumpLeads,
    goalsVersion,
    bumpGoals,
    interviewsVersion,
    bumpInterviews,
    filesVersion,
    bumpFiles,
    profilesCache,
    teamCache,
  };

  const handleCreated = (payload: CreatedPayload) => {
    const labelMap: Record<CreateType, string> = {
      application: "Application logged",
      lead: "Lead added",
      interview: "Interview scheduled",
      profile: "Profile created",
      goal: "Goal added",
    };
    pushToast({
      title: "Created",
      body: labelMap[payload.type],
      tone: "success",
    });
    if (payload.type === "application") bumpApplications();
    else if (payload.type === "profile") bumpProfiles();
    else if (payload.type === "lead") bumpLeads();
    else if (payload.type === "goal") bumpGoals();
    else if (payload.type === "interview") bumpInterviews();
    closeCreate();
  };

  return (
    <UIContext.Provider value={value}>
      {children}

      {/* Application drawer */}
      <ApplicationDrawer
        application={drawerApp}
        open={drawerOpen && drawer?.type === "application"}
        onClose={closeDrawer}
        onSave={async (patch) => {
          if (!drawerApp) return;
          try {
            await api.applications.update(drawerApp.id, patch as Partial<Application> & {
              status?: ApplicationStatus;
              notes?: string;
            });
            pushToast({
              title: "Application updated",
              body: patch.status ? `Status → ${patch.status}` : undefined,
              tone: "success",
            });
            bumpApplications();
          } catch (err) {
            pushToast({
              title: "Update failed",
              body: err instanceof Error ? err.message : "Unknown error",
              tone: "danger",
            });
          }
        }}
      />

      {/* Lead drawer */}
      <LeadDrawer
        lead={drawerLead}
        open={drawerOpen && drawer?.type === "lead"}
        onClose={closeDrawer}
        onSave={async (patch) => {
          if (!drawerLead) return;
          try {
            await api.leads.update(drawerLead.id, patch as Partial<Lead>);
            pushToast({
              title: "Lead updated",
              body: patch.stage ? `Stage → ${patch.stage}` : undefined,
              tone: "success",
            });
            bumpLeads();
          } catch (err) {
            pushToast({
              title: "Update failed",
              body: err instanceof Error ? err.message : "Unknown error",
              tone: "danger",
            });
          }
        }}
      />

      {/* Profile drawer */}
      <ProfileDrawer
        profile={drawerProfile}
        open={drawerOpen && drawer?.type === "profile"}
        onClose={closeDrawer}
        onSave={async (patch) => {
          if (!drawerProfile) return;
          try {
            await api.profiles.update(drawerProfile.id, patch as Partial<Profile>);
            pushToast({
              title: "Profile updated",
              tone: "success",
            });
            bumpProfiles();
          } catch (err) {
            pushToast({
              title: "Update failed",
              body: err instanceof Error ? err.message : "Unknown error",
              tone: "danger",
            });
          }
        }}
      />

      {/* Interview drawer */}
      <InterviewDrawer
        interview={drawerInterview}
        open={drawerOpen && drawer?.type === "interview"}
        onClose={closeDrawer}
        onSave={async (patch) => {
          if (!drawerInterview) return;
          try {
            await api.interviews.update(drawerInterview.id, patch as Partial<Interview>);
            pushToast({
              title: "Interview updated",
              body: patch.status ? `Status → ${patch.status}` : undefined,
              tone: "success",
            });
            bumpInterviews();
          } catch (err) {
            pushToast({
              title: "Update failed",
              body: err instanceof Error ? err.message : "Unknown error",
              tone: "danger",
            });
          }
        }}
      />

      {/* Command palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={closeCommandPalette}
        onOpenDrawer={openDrawer}
        onOpenCreate={openCreate}
      />

      {/* Create modal */}
      <CreateModal
        open={createOpen}
        initialType={createType}
        onClose={closeCreate}
        onCreated={handleCreated}
      />

      {/* Toast container */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </UIContext.Provider>
  );
}
