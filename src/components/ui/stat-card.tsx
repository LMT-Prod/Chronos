import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border bg-card p-3 lg:flex lg:items-center lg:justify-between lg:gap-3 lg:px-5",
        className,
      )}
    >
      <span className="flex min-h-8 items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {label}
      </span>
      <strong className="mt-2 block text-2xl font-semibold lg:mt-0 lg:text-right">
        {value}
        {hint ? (
          <small className="mt-1 block text-xs font-normal text-muted-foreground">
            {hint}
          </small>
        ) : null}
      </strong>
    </div>
  );
}
