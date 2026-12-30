import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { statusEntry, type StatusGroup } from "@/lib/status";

export function StatusBadge({
  status,
  group = "emission",
  surface = false,
  className,
}: {
  status: string;
  group?: StatusGroup;
  surface?: boolean;
  className?: string;
}) {
  const entry = statusEntry(group, status);
  const Icon = entry.icon;
  return (
    <Badge className={cn(surface ? entry.surface : entry.badge, className)}>
      <Icon size={12} aria-hidden="true" className="shrink-0" />
      <span>{entry.label}</span>
    </Badge>
  );
}
