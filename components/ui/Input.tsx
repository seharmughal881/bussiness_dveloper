import { InputHTMLAttributes, forwardRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, icon, ...props }, ref) => (
    <div className="relative">
      {icon && (
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400 pointer-events-none">
          {icon}
        </span>
      )}
      <input
        ref={ref}
        className={cn(
          "h-9 w-full rounded-lg border border-ink-200 bg-white px-3 text-sm text-ink-900 placeholder:text-ink-400",
          "dark:bg-white/5 dark:border-white/10 dark:text-ink-100 dark:placeholder:text-ink-500",
          "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500",
          "transition-all",
          icon && "pl-9",
          className
        )}
        {...props}
      />
    </div>
  )
);
Input.displayName = "Input";

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-9 rounded-lg border border-ink-200 bg-white px-3 pr-8 text-sm text-ink-900",
        "dark:bg-white/5 dark:border-white/10 dark:text-ink-100",
        "focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}
