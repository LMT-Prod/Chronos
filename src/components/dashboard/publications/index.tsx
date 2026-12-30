"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Columns3,
  List,
  Megaphone,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { NativeSelect } from "@/components/ui/native-select";
import { PageHeader } from "@/components/ui/page-header";
import { Confirm, Panel, SelectOptions, type Props } from "../shared";
import {
  parisMonthLabel,
  parisToday,
  parisYearMonth,
  shiftParisMonth,
} from "@/lib/dashboard-utils";
import {
  publicationViewFromParam,
  type PublicationView,
} from "@/lib/navigation";
import {
  canDragPublication,
  canDropOnStatus,
  publicationDragAnnouncement,
  publicationDragInstructions,
  statusDropLabel,
} from "@/lib/publication-drag";
import {
  publicationOrder,
  validatedStatuses,
  type PublicationStatus,
} from "@/lib/publications";
import { networks, publicationStatuses, type PublicationItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PublicationBoard } from "./board";
import { PublicationCalendar } from "./calendar";
import { PublicationCard } from "./card";
import { PublicationDetail } from "./detail";
import { PublicationForm } from "./form";

type Move = { id: string; publishDate: string | null };

function keyboardCoordinates(
  event: KeyboardEvent,
  { currentCoordinates }: { currentCoordinates: { x: number; y: number } },
) {
  const step = 180;
  switch (event.code) {
    case "ArrowRight":
      return { ...currentCoordinates, x: currentCoordinates.x + step };
    case "ArrowLeft":
      return { ...currentCoordinates, x: currentCoordinates.x - step };
    case "ArrowDown":
      return { ...currentCoordinates, y: currentCoordinates.y + step };
    case "ArrowUp":
      return { ...currentCoordinates, y: currentCoordinates.y - step };
    default:
      return currentCoordinates;
  }
}

export function Publications({
  state,
  currentId,
  mutate,
  busy: isBusy,
  view: viewParam = "",
  publicationId = "",
}: Props & { view?: string; publicationId?: string }) {
  const busy = isBusy("publications");
  const router = useRouter();
  const view = publicationViewFromParam(viewParam);
  const [networkFilter, setNetworkFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [mine, setMine] = useState(false);
  const [monthCursor, setMonthCursor] = useState(() => parisYearMonth());
  const [mobileStatus, setMobileStatus] = useState<PublicationStatus>("DRAFT");
  const [wide, setWide] = useState(false);
  const [edit, setEdit] = useState<PublicationItem | "new" | null>(null);
  const [createDate, setCreateDate] = useState("");
  const [remove, setRemove] = useState<PublicationItem | null>(null);
  const [confirmMove, setConfirmMove] = useState<Move | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<
    Record<string, { status?: string; publishDate?: string | null }>
  >({});
  const isAdmin = state.members.find((member) => member.id === currentId)?.role === "ADMIN";
  const today = parisToday();

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const apply = () => setWide(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: keyboardCoordinates }),
  );

  const filtered = useMemo(() => {
    return (state.publications ?? [])
      .map((item) => {
        const override = overrides[item.id];
        if (!override) return item;
        const sameStatus =
          override.status === undefined || override.status === item.status;
        const sameDate =
          override.publishDate === undefined ||
          (override.publishDate || null) === (item.publishDate || null);
        return sameStatus && sameDate ? item : { ...item, ...override };
      })
      .filter((item) => {
        if (networkFilter && item.network !== networkFilter) return false;
        if (statusFilter && item.status !== statusFilter) return false;
        const owner = mine ? currentId : ownerFilter;
        if (owner && item.ownerId !== owner) return false;
        return true;
      });
  }, [
    state.publications,
    overrides,
    networkFilter,
    statusFilter,
    ownerFilter,
    mine,
    currentId,
  ]);

  const selectedBase =
    (state.publications ?? []).find((item) => item.id === publicationId) ?? null;
  const selectedOverride = selectedBase ? overrides[selectedBase.id] : undefined;
  const selected = selectedBase
    ? selectedOverride
      ? { ...selectedBase, ...selectedOverride }
      : selectedBase
    : null;
  const filtersOn = Boolean(networkFilter || statusFilter || ownerFilter || mine);

  function pushQuery(next: { view?: PublicationView; publication?: string | null }) {
    const params = new URLSearchParams(window.location.search);
    params.set("onglet", "publications");
    const vue = next.view ?? view;
    if (vue === "tableau") params.delete("vue");
    else params.set("vue", vue);
    const id = next.publication === undefined ? publicationId : next.publication;
    if (id) params.set("publication", id);
    else params.delete("publication");
    router.push("/?" + params.toString(), { scroll: false });
  }

  async function commit(
    id: string,
    patch: { status?: PublicationStatus; publishDate?: string | null },
    confirmed = false,
  ) {
    const current = (state.publications ?? []).find((item) => item.id === id);
    if (!current) return;
    if (patch.status === current.status && patch.publishDate === undefined) return;
    const isOwner = current.ownerId === currentId;
    if (!canDragPublication({ isAdmin: !!isAdmin, isOwner })) {
      toast.error(
        "Seuls le responsable ou un admin peuvent modifier cette publication.",
      );
      return;
    }
    if (patch.status && patch.status !== current.status) {
      const hasDate =
        patch.publishDate !== undefined
          ? !!patch.publishDate
          : !!current.publishDate;
      if (
        !canDropOnStatus(current.status, patch.status, {
          isAdmin: !!isAdmin,
          isOwner,
          hasDate,
        })
      ) {
        toast.error(
          patch.status === "SCHEDULED" && !hasDate
            ? "Ajoutez une date avant de programmer cette publication."
            : "Ce changement de statut n’est pas autorisé.",
        );
        return;
      }
    }
    if (
      patch.publishDate !== undefined &&
      (patch.publishDate || null) === (current.publishDate || null)
    )
      return;
    if (
      !confirmed &&
      patch.publishDate !== undefined &&
      !isAdmin &&
      validatedStatuses.includes(current.status)
    ) {
      setConfirmMove({ id, publishDate: patch.publishDate });
      return;
    }
    setOverrides((currentOverrides) => ({
      ...currentOverrides,
      [id]: { ...currentOverrides[id], ...patch },
    }));
    const ok = await mutate(
      "publications/" + id,
      "PATCH",
      patch,
      patch.publishDate !== undefined
        ? "Publication déplacée."
        : "Statut mis à jour.",
    );
    if (!ok)
      setOverrides((currentOverrides) => {
        const next = { ...currentOverrides };
        delete next[id];
        return next;
      });
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }
  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const id = String(event.active.id);
    const over = event.over ? String(event.over.id) : "";
    if (over.startsWith("status:"))
      void commit(id, { status: over.slice(7) as PublicationStatus });
    else if (over.startsWith("day:"))
      void commit(id, { publishDate: over.slice(4) });
  }
  function onDragCancel() {
    setActiveId(null);
  }

  const active = filtered.find((item) => item.id === activeId);

  return (
    <>
      <PageHeader
        title="Tout le planning social, au même endroit."
        description="Rédigez, faites valider et suivez les publications de LMT-Media sur chaque réseau."
        action={
          <Button
            id="publications-create"
            onClick={() => {
              setCreateDate("");
              setEdit("new");
            }}
            disabled={busy}
          >
            <Plus size={17} /> Nouvelle publication
          </Button>
        }
      />
      <p className="mb-4 text-xs text-muted-foreground">
        Glissez une carte vers une colonne ou un jour. Au clavier : Espace,
        flèches, Espace. Chaque carte a aussi « Passer à… » et une date.
      </p>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Vue des publications" className="flex flex-wrap gap-2">
          {(
            [
              ["tableau", "Tableau", Columns3],
              ["calendrier", "Calendrier", CalendarDays],
              ["liste", "Liste", List],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                view === id
                  ? "border-primary bg-primary/15 text-foreground"
                  : "border-border text-muted-foreground",
              )}
              onClick={() => pushQuery({ view: id })}
            >
              <Icon size={15} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            aria-label="Filtrer par réseau"
            className="w-auto min-w-36"
            value={networkFilter}
            onChange={(event) => setNetworkFilter(event.target.value)}
          >
            <option value="">Tous les réseaux</option>
            <SelectOptions values={networks} />
          </NativeSelect>
          <NativeSelect
            aria-label="Filtrer par statut"
            className="w-auto min-w-44"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">Tous les statuts</option>
            <SelectOptions values={publicationStatuses} />
          </NativeSelect>
          <NativeSelect
            aria-label="Filtrer par responsable"
            className="w-auto min-w-40"
            value={mine ? currentId : ownerFilter}
            disabled={mine}
            onChange={(event) => setOwnerFilter(event.target.value)}
          >
            <option value="">Tous les responsables</option>
            {state.members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </NativeSelect>
          <label className="inline-flex min-h-11 items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={mine}
              onChange={(event) => setMine(event.target.checked)}
            />
            Mes publications
          </label>
          {filtersOn && (
            <Button
              variant="outline"
              onClick={() => {
                setNetworkFilter("");
                setStatusFilter("");
                setOwnerFilter("");
                setMine(false);
              }}
            >
              Réinitialiser
            </Button>
          )}
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        accessibility={{
          announcements: {
            onDragStart({ active: item }) {
              return publicationDragAnnouncement(
                "start",
                String(item.data.current?.title ?? "Publication"),
              );
            },
            onDragOver({ active: item, over }) {
              return publicationDragAnnouncement(
                "over",
                String(item.data.current?.title ?? "Publication"),
                (over?.data.current?.label as string | undefined) ??
                  (over?.id ? statusDropLabel(String(over.id)) : undefined),
              );
            },
            onDragEnd({ active: item, over }) {
              return publicationDragAnnouncement(
                "end",
                String(item.data.current?.title ?? "Publication"),
                over?.data.current?.label as string | undefined,
              );
            },
            onDragCancel({ active: item }) {
              return publicationDragAnnouncement(
                "cancel",
                String(item.data.current?.title ?? "Publication"),
              );
            },
          },
          screenReaderInstructions: publicationDragInstructions,
        }}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        {view === "tableau" && (
          <>
            <div className="mb-3 md:hidden">
              <NativeSelect
                aria-label="Colonne affichée"
                value={mobileStatus}
                onChange={(event) =>
                  setMobileStatus(event.target.value as PublicationStatus)
                }
              >
                {publicationOrder.map((status) => (
                  <option key={status} value={status}>
                    {publicationStatuses[status]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {!filtered.length ? (
              <EmptyPublications
                empty={!(state.publications ?? []).length}
                busy={busy}
                onCreate={() => {
                  setCreateDate("");
                  setEdit("new");
                }}
                onReset={() => {
                  setNetworkFilter("");
                  setStatusFilter("");
                  setOwnerFilter("");
                  setMine(false);
                }}
              />
            ) : (
              <PublicationBoard
                publications={filtered}
                members={state.members}
                currentId={currentId}
                isAdmin={!!isAdmin}
                today={today}
                busy={busy}
                mobileStatus={mobileStatus}
                onOpen={(id) => pushQuery({ publication: id })}
                onStatus={(id, status) => void commit(id, { status })}
                onDate={(id, date) =>
                  void commit(id, { publishDate: date || null })
                }
              />
            )}
          </>
        )}
        {view === "calendrier" && (
          <Panel
            title={parisMonthLabel(monthCursor.year, monthCursor.month)}
            action={
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Mois précédent"
                  onClick={() =>
                    setMonthCursor((cursor) =>
                      shiftParisMonth(cursor.year, cursor.month, -1),
                    )
                  }
                >
                  <ChevronLeft size={16} />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMonthCursor(parisYearMonth())}
                >
                  Ce mois
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  aria-label="Mois suivant"
                  onClick={() =>
                    setMonthCursor((cursor) =>
                      shiftParisMonth(cursor.year, cursor.month, 1),
                    )
                  }
                >
                  <ChevronRight size={16} />
                </Button>
              </div>
            }
          >
            <PublicationCalendar
              year={monthCursor.year}
              month={monthCursor.month}
              publications={filtered}
              members={state.members}
              currentId={currentId}
              isAdmin={!!isAdmin}
              today={today}
              busy={busy}
              wide={wide}
              onOpen={(id) => pushQuery({ publication: id })}
              onStatus={(id, status) => void commit(id, { status })}
              onDate={(id, date) => void commit(id, { publishDate: date || null })}
              onCreate={(date) => {
                setCreateDate(date);
                setEdit("new");
              }}
            />
          </Panel>
        )}
        {view === "liste" &&
          (!filtered.length ? (
            <EmptyPublications
              empty={!(state.publications ?? []).length}
              busy={busy}
              onCreate={() => {
                setCreateDate("");
                setEdit("new");
              }}
              onReset={() => {
                setNetworkFilter("");
                setStatusFilter("");
                setOwnerFilter("");
                setMine(false);
              }}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered
                .slice()
                .sort((a, b) =>
                  (a.publishDate || "9999").localeCompare(b.publishDate || "9999"),
                )
                .map((publication) => {
                  const owner = publication.ownerId
                    ? state.members.find((member) => member.id === publication.ownerId)
                    : undefined;
                  return (
                    <PublicationCard
                      key={publication.id}
                      publication={publication}
                      ownerName={owner?.name ?? null}
                      ownerColor={owner?.color}
                      canEdit={!!isAdmin || publication.ownerId === currentId}
                      isAdmin={!!isAdmin}
                      today={today}
                      busy={busy}
                      allowDrag={false}
                      onOpen={() => pushQuery({ publication: publication.id })}
                      onStatus={(status) => void commit(publication.id, { status })}
                      onDate={(date) =>
                        void commit(publication.id, { publishDate: date || null })
                      }
                    />
                  );
                })}
            </div>
          ))}
        <DragOverlay>
          {active ? (
            <div className="max-w-xs rounded-lg border bg-card px-3 py-2 text-sm font-semibold shadow-xl">
              {active.title}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {selected && (
        <PublicationDetail
          publication={selected}
          members={state.members}
          emissions={state.emissions}
          currentId={currentId}
          isAdmin={!!isAdmin}
          busy={busy}
          mutate={mutate}
          onClose={() => {
            const id = selected.id;
            pushQuery({ publication: null });
            requestAnimationFrame(() => {
              document
                .querySelector<HTMLElement>(
                  `[data-publication-open="${CSS.escape(id)}"]`,
                )
                ?.focus();
            });
          }}
          onEdit={() => {
            setEdit(selected);
            pushQuery({ publication: null });
          }}
          onDelete={() => {
            setRemove(selected);
            pushQuery({ publication: null });
          }}
        />
      )}
      {edit && (
        <PublicationForm
          key={edit === "new" ? "new-" + createDate : edit.id}
          publication={edit === "new" ? null : edit}
          members={state.members}
          emissions={state.emissions}
          currentId={currentId}
          isAdmin={!!isAdmin}
          mutate={mutate}
          initialDate={edit === "new" ? createDate : undefined}
          onClose={() => {
            const openerId = edit === "new" ? null : edit.id;
            setEdit(null);
            requestAnimationFrame(() => {
              const opener = openerId
                ? document.querySelector<HTMLElement>(
                    `[data-publication-open="${CSS.escape(openerId)}"]`,
                  )
                : document.getElementById("publications-create");
              opener?.focus();
            });
          }}
        />
      )}
      {remove && (
        <Confirm
          title={`Supprimer « ${remove.title} » ?`}
          onClose={() => setRemove(null)}
          onConfirm={() =>
            mutate(
              "publications/" + remove.id,
              "DELETE",
              undefined,
              "Publication supprimée.",
            )
          }
        />
      )}
      {confirmMove && (
        <ConfirmDialog
          title="Déplacer cette publication ?"
          description="Elle est déjà validée ou programmée. Changer la date la renverra en attente de validation."
          confirmLabel="Déplacer"
          onClose={() => setConfirmMove(null)}
          onConfirm={async () => {
            await commit(
              confirmMove.id,
              { publishDate: confirmMove.publishDate },
              true,
            );
            return true;
          }}
        />
      )}
    </>
  );
}

function EmptyPublications({
  empty,
  busy,
  onCreate,
  onReset,
}: {
  empty: boolean;
  busy: boolean;
  onCreate: () => void;
  onReset: () => void;
}) {
  return (
    <Panel title="Publications">
      {empty ? (
        <EmptyState
          icon={Megaphone}
          title="Aucune publication pour le moment"
          description="Le planning social commence par une première idée."
          action={
            <Button onClick={onCreate} disabled={busy}>
              <Plus size={16} /> Créer la première publication
            </Button>
          }
        />
      ) : (
        <EmptyState
          title="Aucun résultat"
          description="Aucune publication ne correspond à ces filtres."
          action={
            <Button variant="outline" onClick={onReset}>
              Réinitialiser les filtres
            </Button>
          }
        />
      )}
    </Panel>
  );
}
