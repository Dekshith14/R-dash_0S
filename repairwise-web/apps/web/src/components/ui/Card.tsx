import React from "react";
import { cn } from "../../lib/utils";

export function Card({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-[var(--p-hairline)] bg-stone-card p-6",
        className,
      )}
    >
      {children}
    </div>
  );
}
