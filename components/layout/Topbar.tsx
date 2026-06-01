import { Bell, Search, Sun, Moon, ChevronDown, Plus, Menu } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTheme } from "./ThemeProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { useApi } from "@/lib/api";
import { useUI } from "@/components/ui-context/UIProvider";

interface TopbarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onMenuClick?: () => void;
}

function roleLabel(role?: string | null): string {
  if (!role) return "User";
  return role
    .split("_")
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

export function Topbar({ title, subtitle, actions, onMenuClick }: TopbarProps) {
  const { theme, toggle } = useTheme();
  const { openCommandPalette } = useUI();
  const { data: session } = useSession();
  const user = session?.user;
  const displayName = user?.name ?? user?.email?.split("@")[0] ?? "—";
  const firstName = displayName.split(" ")[0];

  // Cheap unread badge — request unread-only rows and read the count from
  // the response. Skipped while the session is still resolving so we don't
  // hammer /api/notifications with anonymous requests.
  const { data: notif } = useApi<{ unreadCount: number }>(
    user ? "/api/notifications?unread=true" : null,
  );
  const unread = notif?.unreadCount ?? 0;

  return (
    <header className="sticky top-0 z-30 glass border-b border-ink-200 dark:border-white/5">
      <div className="flex items-center justify-between px-3 sm:px-6 py-3 gap-2 sm:gap-4 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {onMenuClick && (
            <button
              type="button"
              onClick={onMenuClick}
              className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5 shrink-0"
              aria-label="Open sidebar"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-ink-900 dark:text-ink-50 truncate">{title}</h1>
            {subtitle && (
              <p className="text-xs text-ink-500 dark:text-ink-400 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden md:flex relative w-56 lg:w-72">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-400 pointer-events-none" />
            <input
              type="text"
              readOnly
              onFocus={(e) => {
                e.target.blur();
                openCommandPalette();
              }}
              onClick={openCommandPalette}
              placeholder="Search applications, leads, profiles…"
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-ink-100/70 dark:bg-white/5 border border-transparent hover:bg-white dark:hover:bg-white/10 focus:bg-white dark:focus:bg-white/10 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 text-sm outline-none transition-all cursor-pointer"
            />
            <kbd className="hidden lg:inline absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-ink-400 px-1.5 py-0.5 rounded bg-white dark:bg-white/5 border border-ink-200 dark:border-white/10 pointer-events-none">
              ⌘K
            </kbd>
          </div>

          <button
            type="button"
            onClick={openCommandPalette}
            className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>

          {actions && <div className="hidden md:flex items-center gap-2">{actions}</div>}

          <Button variant="primary" size="sm" className="hidden sm:inline-flex">
            <Plus className="w-3.5 h-3.5" /> New
          </Button>

          <button
            onClick={toggle}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg text-ink-600 dark:text-ink-300 hover:bg-ink-100 dark:hover:bg-white/5">
            <Bell className="w-4 h-4" />
            {unread > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-[var(--color-bg-elev)]" />
            )}
          </button>

          <div className="h-7 w-px bg-ink-200 dark:bg-white/10 mx-1 hidden sm:block" />

          <button className="flex items-center gap-2 pr-2 pl-1 py-1 rounded-lg hover:bg-ink-100 dark:hover:bg-white/5">
            <Avatar name={displayName} size={28} />
            <div className="text-left hidden sm:block leading-tight">
              <div className="text-xs font-semibold text-ink-900 dark:text-ink-100">{firstName}</div>
              <div className="text-[10px] uppercase tracking-wider text-ink-400 font-semibold">{roleLabel(user?.role)}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-ink-400 hidden sm:block" />
          </button>
        </div>
      </div>

      {actions && (
        <div className="md:hidden border-t border-ink-100 dark:border-white/5 px-3 py-2 overflow-x-auto">
          <div className="flex items-center gap-2 w-max">{actions}</div>
        </div>
      )}
    </header>
  );
}
