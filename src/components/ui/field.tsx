"use client";
import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Field({
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const errorId = error ? id + "-error" : undefined;
  const control = isValidElement(children)
    ? cloneElement(
        children as ReactElement<{
          id?: string;
          "aria-required"?: boolean;
          "aria-invalid"?: boolean;
          "aria-describedby"?: string;
        }>,
        {
          id,
          "aria-required": required || undefined,
          ...(error
            ? { "aria-invalid": true, "aria-describedby": errorId }
            : {}),
        },
      )
    : children;
  return (
    <div className={cn("grid gap-2 text-xs text-muted-foreground", className)}>
      <div className="flex items-baseline gap-1">
        <label htmlFor={id}>{label}</label>
        {required ? <span aria-hidden="true">*</span> : null}
      </div>
      {control}
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      {error ? (
        <span id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </div>
  );
}
