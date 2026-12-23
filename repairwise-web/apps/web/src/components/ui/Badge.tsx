import React from "react";
import { cn } from "../../lib/utils";

export function Badge({
  variant = "neutral",
  className,
  children,
}: {
  variant?: "neutral" | "brand" | "amber" | "danger" | "emerald";
  className?: string;
  children: React.ReactNode;
}) {
  const styles = {
    neutral:
      "border border-[var(--p-hairline)] bg-stone-raised text-ink-secondary",
    brand:
      "border border-[var(--p-hairline)] bg-stone-raised text-accent",
    amber:
      "border border-amber-700/20 bg-amber-500/10 text-[var(--p-warning)]",
    danger:
      "border border-red-700/25 bg-red-500/10 text-[var(--p-danger)]",
    emerald:
      "border border-emerald-700/20 bg-emerald-500/10 text-[var(--p-positive)]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[12px] font-normal leading-none",
        styles[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
