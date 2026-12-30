import { Minus } from "lucide-react";
import { availStatuses } from "@/lib/types";
import { availabilityMarkIcon, statusClass } from "@/lib/status";
import { cn } from "@/lib/utils";

const labels: Record<string, string> = {
  ...availStatuses,
  ABSENT: "Non renseigné",
  CUSTOM: "Plage précise",
};

export function statusText(status: string) {
  return labels[status] ?? status;
}

export function StatusMark({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const Icon = availabilityMarkIcon[status] ?? Minus;
  const known = status === "YES" || status === "MAYBE" || status === "NO";
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium",
        known
          ? statusClass("availability", status)
          : "border border-border bg-muted/50 text-muted-foreground",
        className,
      )}
    >
      <Icon size={12} aria-hidden="true" className="shrink-0" />
      <span className="truncate">{statusText(status)}</span>
    </span>
  );
}
