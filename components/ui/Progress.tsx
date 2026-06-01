import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  tone = "brand",
}: {
  value: number;
  className?: string;
  tone?: "brand" | "success" | "warn" | "danger";
}) {
  const toneMap = {
    brand: "bg-brand-600",
    success: "bg-emerald-500",
    warn: "bg-amber-500",
    danger: "bg-rose-500",
  };
  return (
    <div
      className={cn(
        "h-2 w-full rounded-full bg-ink-100 dark:bg-white/10 overflow-hidden",
        className
      )}
    >
      <div
        className={cn("h-full rounded-full transition-all", toneMap[tone])}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
