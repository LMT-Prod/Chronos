import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 py-6 text-sm text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-5 text-primary" aria-hidden="true" />
      <div>
        <p className="font-medium text-foreground">{title}</p>
        {description ? <p className="mt-1 text-xs">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
