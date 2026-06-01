import { useEffect, useState } from "react";
import { CheckCircle2, Info, AlertTriangle, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastTone = "success" | "info" | "warn" | "danger";

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  tone?: ToastTone;
}

const TONE_META: Record<
  ToastTone,
  { bar: string; icon: typeof CheckCircle2; iconColor: string }
> = {
  success: {
    bar: "bg-emerald-500",
    icon: CheckCircle2,
    iconColor: "text-emerald-500",
  },
  info: { bar: "bg-sky-500", icon: Info, iconColor: "text-sky-500" },
  warn: {
    bar: "bg-amber-500",
    icon: AlertTriangle,
    iconColor: "text-amber-500",
  },
  danger: { bar: "bg-rose-500", icon: AlertCircle, iconColor: "text-rose-500" },
};

function ToastView({
  toast,
  onDismiss,
}: {
  toast: ToastItem;
  onDismiss: (id: string) => void;
}) {
  const tone = toast.tone ?? "info";
  const meta = TONE_META[tone];
  const Icon = meta.icon;
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Trigger slide-in on next frame
    const t = requestAnimationFrame(() => setShow(true));
    return () => cancelAnimationFrame(t);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "relative w-80 overflow-hidden rounded-xl border border-ink-200 dark:border-white/10",
        "bg-white dark:bg-[var(--color-bg-elev)]",
        "shadow-[var(--shadow-pop)] p-4 pl-5 flex items-start gap-3",
        "transform transition-all duration-200 ease-out",
        show ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
      )}
    >
      <span
        className={cn("absolute left-0 top-0 bottom-0 w-1", meta.bar)}
        aria-hidden="true"
      />
      <Icon className={cn("w-4 h-4 shrink-0 mt-0.5", meta.iconColor)} />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">
          {toast.title}
        </div>
        {toast.body && (
          <div className="mt-0.5 text-xs text-ink-600 dark:text-ink-300">
            {toast.body}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="shrink-0 h-6 w-6 inline-flex items-center justify-center rounded-md text-ink-500 hover:text-ink-700 dark:text-ink-400 dark:hover:text-ink-200 hover:bg-ink-100 dark:hover:bg-white/5 transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto">
          <ToastView toast={t} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  );
}
