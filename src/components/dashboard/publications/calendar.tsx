"use client";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { GripVertical, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { frenchDate, parisMonthDays } from "@/lib/dashboard-utils";
import type { PublicationStatus } from "@/lib/publications";
import {
  networks,
  publicationStatuses,
  type Member,
  type PublicationItem,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { PublicationCard } from "./card";

const weekDayLabels = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export function PublicationCalendar({
  year,
  month,
  publications,
  members,
  currentId,
  isAdmin,
  today,
  busy,
  wide,
  onOpen,
  onStatus,
  onDate,
  onCreate,
}: {
  year: number;
  month: number;
  publications: PublicationItem[];
  members: Member[];
  currentId: string;
  isAdmin: boolean;
  today: string;
  busy: boolean;
  wide: boolean;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: PublicationStatus) => void;
  onDate: (id: string, date: string) => void;
  onCreate: (date: string) => void;
}) {
  const days = parisMonthDays(year, month);
  const monthKey = `${year}-${String(month).padStart(2, "0")}`;
  const byDate = new Map<string, PublicationItem[]>();
  for (const item of publications) {
    if (!item.publishDate) continue;
    const list = byDate.get(item.publishDate) ?? [];
    list.push(item);
    byDate.set(item.publishDate, list);
  }
  const undated = publications.filter((item) => !item.publishDate);
  const visibleDays = wide ? days : days.filter((day) => day.startsWith(monthKey));

  return (
    <div className="space-y-4">
      {wide ? (
        <div>
          <div className="grid grid-cols-7 border-b pb-2 text-center text-xs font-medium text-muted-foreground">
            {weekDayLabels.map((label) => (
              <div key={label}>{label}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 border-l">
            {visibleDays.map((key) => {
              return (
                <DayCell
                  key={key}
                  date={key}
                  label={String(Number(key.slice(8)))}
                  muted={!key.startsWith(monthKey)}
                  isToday={key === today}
                  items={byDate.get(key) ?? []}
                  currentId={currentId}
                  isAdmin={isAdmin}
                  busy={busy}
                  onOpen={onOpen}
                  onCreate={onCreate}
                />
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDays.map((key) => {
            return (
              <AgendaDay
                key={key}
                date={key}
                isToday={key === today}
                items={byDate.get(key) ?? []}
                members={members}
                currentId={currentId}
                isAdmin={isAdmin}
                today={today}
                busy={busy}
                onOpen={onOpen}
                onStatus={onStatus}
                onDate={onDate}
                onCreate={onCreate}
              />
            );
          })}
        </div>
      )}
      {undated.length > 0 && (
        <section className="rounded-xl border p-3">
          <h3 className="text-sm font-semibold">Sans date ({undated.length})</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Glissez une carte sur un jour, ou choisissez la date au clavier.
          </p>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {undated.map((publication) => (
              <FullCard
                key={publication.id}
                publication={publication}
                members={members}
                currentId={currentId}
                isAdmin={isAdmin}
                today={today}
                busy={busy}
                onOpen={onOpen}
                onStatus={onStatus}
                onDate={onDate}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function DayCell({
  date,
  label,
  muted,
  isToday,
  items,
  currentId,
  isAdmin,
  busy,
  onOpen,
  onCreate,
}: {
  date: string;
  label: string;
  muted: boolean;
  isToday: boolean;
  items: PublicationItem[];
  currentId: string;
  isAdmin: boolean;
  busy: boolean;
  onOpen: (id: string) => void;
  onCreate: (date: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "day:" + date,
    data: { kind: "day", date, label: frenchDate(date, "d MMMM") },
  });
  const shown = items.slice(0, 3);
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-h-32 border-r border-b p-1.5",
        muted && "bg-muted/20 text-muted-foreground",
        isOver && "bg-primary/10",
      )}
    >
      <div className="mb-1 flex items-center justify-between">
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-full text-xs",
            isToday && "bg-primary font-semibold text-primary-foreground",
          )}
        >
          {label}
        </span>
        <button
          type="button"
          className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Nouvelle publication le ${frenchDate(date, "d MMMM")}`}
          onClick={() => onCreate(date)}
        >
          <Plus size={14} aria-hidden="true" />
        </button>
      </div>
      <div className="space-y-1">
        {shown.map((item) => (
          <MonthChip
            key={item.id}
            publication={item}
            canEdit={!busy && (isAdmin || item.ownerId === currentId)}
            onOpen={() => onOpen(item.id)}
          />
        ))}
        {items.length > shown.length && (
          <p className="px-1 text-xs text-muted-foreground">
            +{items.length - shown.length}
          </p>
        )}
      </div>
    </div>
  );
}

function MonthChip({
  publication,
  canEdit,
  onOpen,
}: {
  publication: PublicationItem;
  canEdit: boolean;
  onOpen: () => void;
}) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, isDragging } =
    useDraggable({
      id: publication.id,
      disabled: !canEdit,
      data: {
        title: publication.title,
        status: publication.status,
        publishDate: publication.publishDate,
      },
    });
  const network =
    networks[publication.network as keyof typeof networks] ?? publication.network;
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex items-center gap-0.5 rounded border px-1 py-0.5",
        isDragging && "opacity-40",
      )}
    >
      <button
        type="button"
        data-publication-open={publication.id}
        onClick={onOpen}
        className="min-h-8 min-w-0 flex-1 truncate text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="block truncate">{publication.title}</span>
        <span className="block truncate text-muted-foreground">
          {publicationStatuses[publication.status as keyof typeof publicationStatuses]}
          {" · "}
          {network}
        </span>
      </button>
      {canEdit && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`Déplacer « ${publication.title} »`}
          {...listeners}
          {...attributes}
        >
          <GripVertical size={12} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function AgendaDay({
  date,
  isToday,
  items,
  members,
  currentId,
  isAdmin,
  today,
  busy,
  onOpen,
  onStatus,
  onDate,
  onCreate,
}: {
  date: string;
  isToday: boolean;
  items: PublicationItem[];
  members: Member[];
  currentId: string;
  isAdmin: boolean;
  today: string;
  busy: boolean;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: PublicationStatus) => void;
  onDate: (id: string, date: string) => void;
  onCreate: (date: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "day:" + date,
    data: { kind: "day", date, label: frenchDate(date, "EEEE d MMMM") },
  });
  return (
    <section
      ref={setNodeRef}
      className={cn(
        "rounded-xl border p-3",
        isOver && "border-primary bg-primary/10",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className={cn("text-sm font-semibold", isToday && "text-primary")}>
          {frenchDate(date, "EEEE d MMMM")}
          {isToday ? " · aujourd’hui" : ""}
        </h3>
        <Button type="button" variant="outline" size="sm" onClick={() => onCreate(date)}>
          <Plus size={14} /> Ajouter
        </Button>
      </div>
      {items.length ? (
        <div className="mt-3 grid gap-2">
          {items.map((publication) => (
            <FullCard
              key={publication.id}
              publication={publication}
              members={members}
              currentId={currentId}
              isAdmin={isAdmin}
              today={today}
              busy={busy}
              onOpen={onOpen}
              onStatus={onStatus}
              onDate={onDate}
            />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Aucune publication.</p>
      )}
    </section>
  );
}

function FullCard({
  publication,
  members,
  currentId,
  isAdmin,
  today,
  busy,
  onOpen,
  onStatus,
  onDate,
}: {
  publication: PublicationItem;
  members: Member[];
  currentId: string;
  isAdmin: boolean;
  today: string;
  busy: boolean;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: PublicationStatus) => void;
  onDate: (id: string, date: string) => void;
}) {
  const owner = publication.ownerId
    ? members.find((member) => member.id === publication.ownerId)
    : undefined;
  return (
    <PublicationCard
      publication={publication}
      ownerName={owner?.name ?? null}
      ownerColor={owner?.color}
      canEdit={isAdmin || publication.ownerId === currentId}
      isAdmin={isAdmin}
      today={today}
      busy={busy}
      onOpen={() => onOpen(publication.id)}
      onStatus={(status) => onStatus(publication.id, status)}
      onDate={(date) => onDate(publication.id, date)}
    />
  );
}
