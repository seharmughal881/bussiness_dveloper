import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "./Card";

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  accent = "brand",
  sub,
}: {
  label: string;
  value: string | number;
  delta?: number;
  icon?: LucideIcon;
  accent?: "brand" | "info" | "warn" | "success" | "purple";
  sub?: string;
}) {
  const accentMap = {
    brand: "from-brand-700 to-brand-900 text-brand-100",
    info: "from-sky-600 to-sky-800 text-sky-100",
    warn: "from-amber-500 to-amber-700 text-amber-50",
    success: "from-emerald-600 to-emerald-800 text-emerald-100",
    purple: "from-violet-600 to-violet-800 text-violet-100",
  } as const;

  const positive = (delta ?? 0) >= 0;
  return (
    <Card className="p-5 relative overflow-hidden group hover:shadow-[var(--shadow-pop)] transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-ink-500 dark:text-ink-400 uppercase tracking-wide">
            {label}
          </div>
          <div className="mt-2 text-2xl font-bold text-ink-900 dark:text-ink-100 tracking-tight">
            {value}
          </div>
          {sub && (
            <div className="mt-1 text-xs text-ink-500 dark:text-ink-400">{sub}</div>
          )}
        </div>
        {Icon && (
          <div
            className={cn(
              "rounded-xl p-2.5 bg-gradient-to-br shadow-sm",
              accentMap[accent]
            )}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      {typeof delta === "number" && (
        <div className="mt-3 flex items-center gap-1 text-xs">
          {positive ? (
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
          )}
          <span
            className={cn(
              "font-semibold",
              positive ? "text-emerald-600" : "text-rose-600"
            )}
          >
            {positive ? "+" : ""}
            {delta}%
          </span>
          <span className="text-ink-500 dark:text-ink-400">vs last week</span>
        </div>
      )}
    </Card>
  );
}
