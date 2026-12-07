import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

interface RouteBadgeProps {
  number: string;
  color: string;
  size?: "sm" | "md";
  className?: string;
}

export function RouteBadge({ number, color, size = "sm", className }: RouteBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md font-bold tracking-tight text-white shadow-xs",
        size === "sm" ? "px-2 py-0.5 text-[11px] leading-4" : "px-2.5 py-1 text-xs leading-4",
        className
      )}
      style={{ backgroundColor: color }}
    >
      {number}
    </span>
  );
}

export function CodeChip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] font-medium tracking-tight text-slate-600 dark:text-slate-300",
        className
      )}
    >
      {children}
    </span>
  );
}
