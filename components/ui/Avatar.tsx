import { cn, initials } from "@/lib/utils";

const colors = [
  "bg-brand-700 text-white",
  "bg-violet-600 text-white",
  "bg-amber-600 text-white",
  "bg-emerald-600 text-white",
  "bg-rose-600 text-white",
  "bg-sky-600 text-white",
  "bg-fuchsia-600 text-white",
];

function hashName(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return Math.abs(h) % colors.length;
}

export function Avatar({
  name,
  size = 32,
  src,
  className,
  ring = false,
}: {
  name: string;
  size?: number;
  src?: string;
  className?: string;
  ring?: boolean;
}) {
  const color = colors[hashName(name)];
  return (
    <span
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold uppercase select-none shrink-0",
        color,
        ring && "ring-2 ring-white dark:ring-[var(--color-bg-elev)]",
        className
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="w-full h-full rounded-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function AvatarStack({ names, size = 28 }: { names: string[]; size?: number }) {
  return (
    <div className="flex -space-x-2">
      {names.slice(0, 4).map((n) => (
        <Avatar key={n} name={n} size={size} ring />
      ))}
      {names.length > 4 && (
        <span
          style={{ width: size, height: size, fontSize: size * 0.38 }}
          className="inline-flex items-center justify-center rounded-full bg-ink-200 dark:bg-white/10 font-semibold text-ink-700 dark:text-ink-200 ring-2 ring-white dark:ring-[var(--color-bg-elev)]"
        >
          +{names.length - 4}
        </span>
      )}
    </div>
  );
}
