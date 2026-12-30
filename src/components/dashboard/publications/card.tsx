"use client";
import { useDraggable } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { StatusBadge } from "@/components/ui/status-badge";
import { frenchDate, initials } from "@/lib/dashboard-utils";
import { memberTint } from "@/lib/member-color";
import { nextStatuses, type PublicationStatus } from "@/lib/publications";
import { networks, publicationStatuses, type PublicationItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PublicationCard({
  publication,
  ownerName,
  ownerColor,
  canEdit,
  isAdmin,
  today,
  busy,
  allowDrag = true,
  onOpen,
  onStatus,
  onDate,
}: {
  publication: PublicationItem;
  ownerName: string | null;
  ownerColor?: string;
  canEdit: boolean;
  isAdmin: boolean;
  today: string;
  busy: boolean;
  allowDrag?: boolean;
  onOpen: () => void;
  onStatus: (status: PublicationStatus) => void;
  onDate: (date: string) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: publication.id,
      disabled: !canEdit || busy || !allowDrag,
      data: {
        title: publication.title,
        status: publication.status,
        publishDate: publication.publishDate,
      },
    });
  const moves = canEdit
    ? nextStatuses(publication.status, {
        isAdmin,
        isOwner: true,
        hasDate: !!publication.publishDate,
      })
    : [];
  const late =
    !!publication.publishDate &&
    publication.publishDate < today &&
    ["VALIDATED", "SCHEDULED"].includes(publication.status);
  const network =
    networks[publication.network as keyof typeof networks] ?? publication.network;
  const wait =
    publication.status === "REVIEW"
      ? isAdmin
        ? "À valider"
        : "Attend un admin"
      : late
        ? "Date dépassée"
        : null;

  return (
    <article
      ref={setNodeRef}
      data-testid={"publication-card-" + publication.id}
      className={cn(
        "flex flex-col gap-2 rounded-lg border bg-card p-3 text-left",
        late && "border-destructive/50",
        isDragging && "opacity-40",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          data-publication-open={publication.id}
          onClick={onOpen}
          className="min-h-11 min-w-0 flex-1 rounded-md text-left text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {publication.title}
        </button>
        {canEdit && allowDrag && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Déplacer « ${publication.title} »`}
            {...listeners}
            {...attributes}
          >
            <GripVertical size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge className="border-primary/25 bg-primary/10 text-primary">
          {network}
        </Badge>
        <StatusBadge status={publication.status} group="publication" />
      </div>
      <p className="text-xs text-muted-foreground">
        {publication.publishDate
          ? frenchDate(publication.publishDate, "EEE d MMM") +
            (publication.publishTime ? " · " + publication.publishTime : "")
          : "Date à définir"}
      </p>
      <p className="flex items-center gap-2 text-xs">
        {ownerName ? (
          <>
            <span
              className="inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold"
              style={
                ownerColor ? memberTint(ownerColor) : undefined
              }
              aria-hidden="true"
            >
              {initials(ownerName)}
            </span>
            {ownerName}
          </>
        ) : (
          <span className="text-muted-foreground">Sans responsable</span>
        )}
      </p>
      {wait && (
        <p className={late ? "text-xs text-destructive" : "text-xs text-warning"}>
          {wait}
        </p>
      )}
      {canEdit && (
        <details className="text-xs">
          <summary className="min-h-11 cursor-pointer py-2 text-muted-foreground">
            Déplacer au clavier
          </summary>
          <div className="grid gap-2 pb-1">
            <NativeSelect
              aria-label={`Passer « ${publication.title} » à un autre statut`}
              defaultValue=""
              disabled={busy || moves.length === 0}
              onChange={(event) => {
                const status = event.target.value as PublicationStatus;
                event.target.value = "";
                if (status) onStatus(status);
              }}
            >
              <option value="">
                {moves.length ? "Passer à…" : "Aucun statut suivant"}
              </option>
              {moves.map((status) => (
                <option key={status} value={status}>
                  {publicationStatuses[status]}
                </option>
              ))}
            </NativeSelect>
            <Input
              type="date"
              aria-label={`Nouvelle date pour « ${publication.title} »`}
              value={publication.publishDate ?? ""}
              disabled={busy}
              onChange={(event) => onDate(event.target.value)}
            />
          </div>
        </details>
      )}
    </article>
  );
}
