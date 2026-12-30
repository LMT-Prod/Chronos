"use client";
import { useDroppable } from "@dnd-kit/core";
import { PublicationCard } from "./card";
import { publicationOrder, type PublicationStatus } from "@/lib/publications";
import { publicationStatuses, type Member, type PublicationItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PublicationBoard({
  publications,
  members,
  currentId,
  isAdmin,
  today,
  busy,
  mobileStatus,
  onOpen,
  onStatus,
  onDate,
}: {
  publications: PublicationItem[];
  members: Member[];
  currentId: string;
  isAdmin: boolean;
  today: string;
  busy: boolean;
  mobileStatus: string;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: PublicationStatus) => void;
  onDate: (id: string, date: string) => void;
}) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {publicationOrder.map((status) => (
        <Column
          key={status}
          status={status}
          hiddenOnMobile={status !== mobileStatus}
          items={publications
            .filter((item) => item.status === status)
            .sort((a, b) =>
              (a.publishDate || "9999").localeCompare(b.publishDate || "9999"),
            )}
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
  );
}

function Column({
  status,
  hiddenOnMobile,
  items,
  members,
  currentId,
  isAdmin,
  today,
  busy,
  onOpen,
  onStatus,
  onDate,
}: {
  status: PublicationStatus;
  hiddenOnMobile: boolean;
  items: PublicationItem[];
  members: Member[];
  currentId: string;
  isAdmin: boolean;
  today: string;
  busy: boolean;
  onOpen: (id: string) => void;
  onStatus: (id: string, status: PublicationStatus) => void;
  onDate: (id: string, date: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "status:" + status,
    data: { kind: "status", status, label: publicationStatuses[status] },
  });
  return (
    <section
      ref={setNodeRef}
      className={cn(
        "flex w-[min(100%,18rem)] shrink-0 flex-col gap-2 rounded-xl border bg-muted/20 p-2",
        hiddenOnMobile && "max-md:hidden",
        isOver && "border-primary bg-primary/10",
      )}
      aria-label={publicationStatuses[status]}
    >
      <h3 className="flex items-center justify-between px-1 text-xs font-semibold">
        {publicationStatuses[status]}
        <span className="text-muted-foreground">{items.length}</span>
      </h3>
      <div className="flex min-h-24 flex-col gap-2">
        {items.map((publication) => {
          const owner = publication.ownerId
            ? members.find((member) => member.id === publication.ownerId)
            : undefined;
          const canEdit = isAdmin || publication.ownerId === currentId;
          return (
            <PublicationCard
              key={publication.id}
              publication={publication}
              ownerName={owner?.name ?? null}
              ownerColor={owner?.color}
              canEdit={canEdit}
              isAdmin={isAdmin}
              today={today}
              busy={busy}
              onOpen={() => onOpen(publication.id)}
              onStatus={(next) => onStatus(publication.id, next)}
              onDate={(date) => onDate(publication.id, date)}
            />
          );
        })}
      </div>
    </section>
  );
}
