import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  as: Tag = "h2",
  title,
  description,
  action,
  className,
}: {
  as?: "h1" | "h2";
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-wrap items-start justify-between gap-4",
        className,
      )}
    >
      <div className="min-w-0">
        <Tag
          className={
            Tag === "h1"
              ? "flex items-center gap-4 text-3xl font-semibold tracking-tight"
              : "text-lg font-semibold tracking-tight"
          }
        >
          {title}
        </Tag>
        {description ? (
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
