import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  Kanban,
  Calendar,
  UserCog,
  BarChart3,
  Target,
  Activity,
  Bell,
  MessageSquare,
  FolderOpen,
  FileText,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/mock";

const NAV = [
  { section: "Workspace", items: [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/applications", label: "Applications", icon: Briefcase, badge: "64" },
    { href: "/leads", label: "Leads CRM", icon: Kanban, badge: "28" },
    { href: "/calendar", label: "Calendar", icon: Calendar },
  ]},
  { section: "People", items: [
    { href: "/profiles", label: "Profiles", icon: Users },
    { href: "/developer", label: "Developer View", icon: UserCog },
  ]},
  { section: "Insights", items: [
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/goals", label: "Goals & KPIs", icon: Target },
    { href: "/activity", label: "Activity Log", icon: Activity },
  ]},
  { section: "Operate", items: [
    { href: "/communications", label: "Communications", icon: MessageSquare },
    { href: "/notifications", label: "Notifications", icon: Bell, badge: "3" },
    { href: "/files", label: "Files", icon: FolderOpen },
    { href: "/reports", label: "Reports", icon: FileText },
    { href: "/settings", label: "Settings", icon: Settings },
  ]},
];

function SidebarBody({ onItemClick, showClose, onClose }: { onItemClick?: () => void; showClose?: boolean; onClose?: () => void }) {
  const router = useRouter();
  return (
    <>
      <div className="px-5 py-5 flex items-center gap-3 border-b border-ink-100 dark:border-white/5">
        <div className="w-9 h-9 rounded-xl brand-gradient flex items-center justify-center shadow-sm">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="leading-tight flex-1 min-w-0">
          <div className="text-sm font-bold text-ink-900 dark:text-ink-100 truncate">{BRAND.name}</div>
          <div className="text-[10px] uppercase tracking-wider text-ink-400 font-medium">Portal v1.0</div>
        </div>
        {showClose && (
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
        {NAV.map((group) => (
          <div key={group.section}>
            <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-400">
              {group.section}
            </div>
            <div className="space-y-0.5">
              {group.items.map((it) => {
                const active = router.pathname === it.href;
                const Icon = it.icon;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    onClick={onItemClick}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group",
                      active
                        ? "bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-100"
                        : "text-ink-600 hover:bg-ink-50 dark:text-ink-300 dark:hover:bg-white/5"
                    )}
                  >
                    <Icon className={cn("w-4 h-4 shrink-0", active ? "text-brand-700 dark:text-brand-300" : "text-ink-400 group-hover:text-ink-600 dark:group-hover:text-ink-200")} />
                    <span className="flex-1">{it.label}</span>
                    {it.badge && (
                      <span className={cn(
                        "text-[10px] font-semibold px-1.5 py-0.5 rounded-full",
                        active ? "bg-brand-200/60 text-brand-900 dark:bg-brand-700/40 dark:text-brand-100" : "bg-ink-100 text-ink-600 dark:bg-white/10 dark:text-ink-300"
                      )}>
                        {it.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="m-3 p-3 rounded-xl brand-gradient text-white">
        <div className="text-xs font-semibold mb-0.5">Upgrade to Pro</div>
        <div className="text-[11px] opacity-80 mb-2">Auto-apply, AI proposals, browser extension.</div>
        <button className="w-full text-xs font-semibold bg-white/15 hover:bg-white/25 transition rounded-md py-1.5">
          See plans
        </button>
      </div>
    </>
  );
}

export function Sidebar({ open = false, onClose }: { open?: boolean; onClose?: () => void }) {
  const router = useRouter();

  useEffect(() => {
    if (!onClose) return;
    const handler = () => onClose();
    router.events.on("routeChangeStart", handler);
    return () => router.events.off("routeChangeStart", handler);
  }, [router.events, onClose]);

  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, [open]);

  return (
    <>
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-ink-200 dark:border-white/5 bg-white dark:bg-[var(--color-bg-elev)] h-screen sticky top-0">
        <SidebarBody />
      </aside>

      <div
        onClick={onClose}
        className={cn(
          "lg:hidden fixed inset-0 z-40 bg-ink-900/40 backdrop-blur-sm transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0 pointer-events-none"
        )}
        aria-hidden="true"
      />

      <aside
        className={cn(
          "lg:hidden fixed inset-y-0 left-0 z-50 flex flex-col w-72 max-w-[85vw] border-r border-ink-200 dark:border-white/5 bg-white dark:bg-[var(--color-bg-elev)] shadow-xl transition-transform duration-200 ease-out",
          open ? "translate-x-0" : "-translate-x-full"
        )}
        aria-hidden={!open}
        role="dialog"
        aria-label="Sidebar navigation"
      >
        <SidebarBody onItemClick={onClose} showClose onClose={onClose} />
      </aside>
    </>
  );
}
