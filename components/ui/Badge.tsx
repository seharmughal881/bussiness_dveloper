import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone =
  | "brand"
  | "neutral"
  | "success"
  | "warn"
  | "danger"
  | "info"
  | "purple"
  | "pink";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  dot?: boolean;
}

const tones: Record<Tone, string> = {
  brand:
    "bg-brand-50 text-brand-800 ring-1 ring-brand-200/60 dark:bg-brand-900/40 dark:text-brand-200 dark:ring-brand-700/40",
  neutral:
    "bg-ink-100 text-ink-700 ring-1 ring-ink-200 dark:bg-white/5 dark:text-ink-200 dark:ring-white/10",
  success:
    "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:ring-emerald-700/40",
  warn:
    "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:ring-amber-700/40",
  danger:
    "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:ring-rose-700/40",
  info:
    "bg-sky-50 text-sky-700 ring-1 ring-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-700/40",
  purple:
    "bg-violet-50 text-violet-700 ring-1 ring-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:ring-violet-700/40",
  pink:
    "bg-pink-50 text-pink-700 ring-1 ring-pink-200 dark:bg-pink-900/30 dark:text-pink-300 dark:ring-pink-700/40",
};

const dotColors: Record<Tone, string> = {
  brand: "bg-brand-600",
  neutral: "bg-ink-500",
  success: "bg-emerald-500",
  warn: "bg-amber-500",
  danger: "bg-rose-500",
  info: "bg-sky-500",
  purple: "bg-violet-500",
  pink: "bg-pink-500",
};

export function Badge({ className, tone = "neutral", dot, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className
      )}
      {...props}
    >
      {dot && <span className={cn("w-1.5 h-1.5 rounded-full", dotColors[tone])} />}
      {children}
    </span>
  );
}
