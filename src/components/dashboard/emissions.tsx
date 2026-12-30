"use client";
import { NativeSelect } from "@/components/ui/native-select";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  Pencil,
  Trash2,
  GripVertical,
  Clock3,
  ShieldCheck,
  CalendarDays,
  Download,
  ListVideo,
} from "lucide-react";
import { ActionsMenu } from "@/components/ui/actions-menu";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { emissionHref } from "@/lib/navigation";
import {
  emissionDeletionNotice,
  episodeMatchesQuery,
  sortEpisodesByDate,
  type EpisodeSort,
} from "@/lib/episode-list";
import {
  sequenceDragAnnouncement,
  sequenceDragInstructions,
} from "@/lib/sequence-drag";
import {
  applySequenceOrder,
  cumulativeStarts,
  dropSequenceOverride,
  reorderSequenceIds,
  serverSequenceIds,
} from "@/lib/sequence-order";
import { conductorNotificationPreview } from "@/lib/dm-targets";
import { statuses, type Episode, type Sequence } from "@/lib/types";
import { frenchDate } from "@/lib/dashboard-utils";
import { cn } from "@/lib/utils";
import {
  Panel,
  Editor,
  Confirm,
  Docs,
  Empty,
  type Props,
  type Field,
} from "./shared";
import { Tasks } from "./tasks";

function draggedTitle(entry: {
  data: { current?: { title?: unknown } | null };
}) {
  const title = entry.data.current?.title;
  return typeof title === "string" && title ? title : "Séquence";
}

function SortableSequence({
  sequence,
  start,
  onEdit,
  onRemove,
  busy,
}: {
  sequence: Sequence;
  start: string;
  onEdit: () => void;
  onRemove: () => void;
  busy: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id: sequence.id,
      disabled: busy,
      data: { title: sequence.title },
    });
  const duration =
    sequence.duration == null ? "durée non renseignée" : sequence.duration + " min";
  return (
    <div
      className="flex flex-wrap items-center gap-2 bg-card py-3"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <button
        className="flex size-11 touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={"Déplacer " + sequence.title}
        {...attributes}
        {...listeners}
      >
        <GripVertical size={19} />
      </button>
      <span className="hidden text-xs text-muted-foreground sm:inline">
        {String(sequence.order + 1).padStart(2, "0")}
      </span>
      <div className="min-w-24 flex-1 [&>strong]:text-sm [&>strong]:font-medium [&>p]:whitespace-pre-wrap [&>p]:text-xs [&>p]:text-muted-foreground">
        <strong>{sequence.title}</strong>
        {sequence.notes && <p>{sequence.notes}</p>}
      </div>
      <span
        className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
        aria-label={"Début " + start + ", " + duration}
      >
        <span className="font-medium text-foreground">{start}</span>
        {" · "}
        {sequence.duration ?? "—"} min
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={"Modifier " + sequence.title}
        disabled={busy}
        onClick={onEdit}
      >
        <Pencil size={15} />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={"Supprimer " + sequence.title}
        disabled={busy}
        onClick={onRemove}
      >
        <Trash2 size={15} />
      </Button>
    </div>
  );
}

export function Emissions({
  state,
  currentId,
  mutate,
  undoDelete,
  busy: isBusy,
  emissionId = "",
}: Props & { emissionId?: string }) {
  const emissionBusy = isBusy("emissions");
  const sequenceBusy = isBusy("sequences");
  const router = useRouter();
  const [edit, setEdit] = useState<Episode | "new" | null>(null);
  const [sequence, setSequence] = useState<Sequence | "new" | null>(null);
  const [remove, setRemove] = useState<{
    path: string;
    title: string;
    description?: string;
  } | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<EpisodeSort>("date-asc");
  const [exporting, setExporting] = useState(false);
  const [confirmValidate, setConfirmValidate] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notifyDiscord, setNotifyDiscord] = useState(false);
  const [orders, setOrders] = useState<Record<string, string[]>>({});
  const reorderLock = useRef(false);
  const requested =
    state.emissions.find((item) => item.id === emissionId) ?? null;
  const fallback =
    state.emissions.find((item) => item.status === "PREP") ?? state.emissions[0];
  const episode = requested ?? fallback ?? null;
  const orderSignature = state.emissions
    .map((item) => item.id + ":" + serverSequenceIds(item.sequences).join(","))
    .join("|");
  const [orderEpoch, setOrderEpoch] = useState(orderSignature);
  if (orderEpoch !== orderSignature) {
    setOrderEpoch(orderSignature);
    setOrders((current) => {
      let changed = false;
      const next = { ...current };
      for (const item of state.emissions) {
        const override = next[item.id];
        if (!override) continue;
        if (
          dropSequenceOverride(
            serverSequenceIds(item.sequences),
            override,
            false,
          ) === null
        ) {
          delete next[item.id];
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }
  useEffect(() => {
    if (!episode || emissionId === episode.id) return;
    router.replace(emissionHref(episode.id), { scroll: false });
  }, [episode, emissionId, router]);
  const admin = state.members.find((m) => m.id === currentId)?.role === "ADMIN";
  const sequences = episode
    ? applySequenceOrder(episode.sequences, orders[episode.id] ?? null)
    : [];
  const starts = cumulativeStarts(sequences.map((item) => item.duration));
  const listed = sortEpisodesByDate(
    state.emissions.filter(
      (item) =>
        (!statusFilter || item.status === statusFilter) &&
        episodeMatchesQuery(item, query),
    ),
    sort,
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 5 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const fields: Field[] = [
    { name: "title", label: "Titre", required: true },
    { name: "number", label: "Numéro", type: "number", min: 1 },
    { name: "date", label: "Date d’enregistrement", type: "date" },
    { name: "time", label: "Heure", type: "time" },
    { name: "status", label: "Statut", options: statuses },
    { name: "description", label: "Description", type: "textarea" },
  ];
  const seqFields: Field[] = [
    { name: "title", label: "Titre de la séquence", required: true },
    {
      name: "duration",
      label: "Durée en minutes",
      type: "number",
      min: 0,
      max: 1440,
    },
    { name: "notes", label: "Notes", type: "textarea" },
  ];
  function selectEpisode(id: string) {
    router.replace(emissionHref(id), { scroll: false });
  }
  async function reorder(event: DragEndEvent) {
    if (!episode || reorderLock.current || sequenceBusy) return;
    if (!event.over || event.active.id === event.over.id) return;
    const emissionKey = episode.id;
    const currentIds = sequences.map((item) => item.id);
    const next = reorderSequenceIds(
      currentIds,
      String(event.active.id),
      String(event.over.id),
    );
    if (!next) return;
    reorderLock.current = true;
    setOrders((prev) => ({ ...prev, [emissionKey]: next }));
    const ok = await mutate(
      "sequences/reorder",
      "POST",
      next,
      "Séquence déplacée.",
    );
    reorderLock.current = false;
    if (!ok) {
      setOrders((prev) => {
        const copy = { ...prev };
        delete copy[emissionKey];
        return copy;
      });
      toast.error("L’ordre précédent a été rétabli.");
    }
  }
  async function downloadPdf() {
    if (!episode) return;
    setExporting(true);
    try {
      const { downloadConductorPdf } = await import("@/lib/conductor-pdf");
      await downloadConductorPdf(episode);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Impossible de générer le PDF.",
      );
    } finally {
      setExporting(false);
    }
  }
  const preview = episode ? conductorNotificationPreview(episode) : null;
  return (
    <>
      <PageHeader
        title="De l’idée au dernier mot."
        description="Chaque épisode a son espace, son équipe et son fil conducteur."
        action={
          <Button disabled={emissionBusy} onClick={() => setEdit("new")}>
            <Plus size={17} /> Nouvelle émission
          </Button>
        }
      />
      <div className="grid gap-5 md:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="flex min-w-0 flex-col gap-3">
          <Input
            value={query}
            aria-label="Rechercher une émission"
            placeholder="Rechercher une émission"
            onChange={(event) => setQuery(event.target.value)}
          />
          <label className="text-xs text-muted-foreground">
            Trier par date
            <NativeSelect
              className="mt-1"
              aria-label="Trier par date"
              value={sort}
              onChange={(event) => setSort(event.target.value as EpisodeSort)}
            >
              <option value="date-asc">Date croissante</option>
              <option value="date-desc">Date décroissante</option>
            </NativeSelect>
          </label>
          <label className="sr-only" htmlFor="episode-filter">
            Filtrer par statut
          </label>
          <NativeSelect
            id="episode-filter"
            aria-label="Filtrer par statut"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">Tous les statuts</option>
            {Object.entries(statuses).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </NativeSelect>
          {listed.length ? (
            <ul className="flex flex-col gap-3" aria-label="Émissions">
              {listed.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={episode?.id === item.id}
                    aria-current={episode?.id === item.id ? "true" : undefined}
                    onClick={() => selectEpisode(item.id)}
                    className={cn(
                      "flex w-full flex-col items-start gap-2 rounded-lg border bg-card p-3 text-left shadow-sm transition-colors",
                      "hover:border-primary/40 hover:bg-accent/40",
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      episode?.id === item.id
                        ? "border-primary bg-primary/10"
                        : "border-border",
                    )}
                  >
                    <span className="text-xs font-medium tracking-widest text-muted-foreground">
                      ÉPISODE {item.number ?? "—"}
                    </span>
                    <StatusBadge status={item.status} />
                    <strong className="text-sm font-semibold leading-snug">
                      {item.title}
                    </strong>
                    <small className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays size={13} aria-hidden="true" />
                      {item.date
                        ? frenchDate(item.date, "d MMM yyyy")
                        : "Date à définir"}
                      {item.time ? " · " + item.time : ""}
                    </small>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={ListVideo}
              title={
                state.emissions.length
                  ? "Aucune émission ne correspond"
                  : "Aucune émission"
              }
              description={
                state.emissions.length
                  ? "Modifiez la recherche ou le statut."
                  : "Créez la première émission pour commencer."
              }
            />
          )}
        </aside>
        <div className="min-w-0">
          {episode ? (
            <>
              <Panel
                title={"Ép. " + (episode.number ?? "—") + " · " + episode.title}
                action={
                  <div className="flex items-center">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Modifier l’émission"
                      disabled={emissionBusy}
                      onClick={() => setEdit(episode)}
                    >
                      <Pencil size={17} />
                    </Button>
                    {admin && (
                      <ActionsMenu
                        label="Autres actions de l’émission"
                        disabled={emissionBusy}
                        actions={[
                          {
                            label: "Supprimer",
                            name: "Supprimer cette émission",
                            destructive: true,
                            onSelect: () =>
                              setRemove({
                                path: "emissions/" + episode.id,
                                title: episode.title,
                                description:
                                  "Cette suppression est définitive. " +
                                  emissionDeletionNotice,
                              }),
                          },
                        ]}
                      />
                    )}
                  </div>
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    status={episode.fcValidated ? "VALIDATED" : "PENDING"}
                    group="validation"
                    className="px-3 py-1.5 text-sm"
                  />
                  <StatusBadge status={episode.status} />
                </div>
                {episode.fcValidated && (
                  <p className="mt-3 text-xs text-success">
                    Validé par {episode.fcValidatedBy || "un administrateur"}
                  </p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">
                  {episode.date ? frenchDate(episode.date) : "Date à définir"}
                  {episode.time ? " à " + episode.time : ""}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {admin && (
                    <Button
                      variant={episode.fcValidated ? "outline" : "default"}
                      disabled={emissionBusy}
                      onClick={() => {
                        if (episode.fcValidated) setConfirmClear(true);
                        else {
                          setNotifyDiscord(false);
                          setConfirmValidate(true);
                        }
                      }}
                    >
                      <ShieldCheck size={17} />
                      {episode.fcValidated
                        ? "Retirer la validation"
                        : "Valider le fil conducteur"}
                    </Button>
                  )}
                  {episode.fcValidated && (
                    <Button
                      variant="outline"
                      disabled={emissionBusy || exporting}
                      onClick={() => void downloadPdf()}
                    >
                      <Download size={17} />
                      {exporting ? "Génération du PDF…" : "Télécharger le PDF"}
                    </Button>
                  )}
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">
                  {episode.description ||
                    "Aucune description pour cette émission."}
                </p>
              </Panel>
              <Panel
                title="Le fil conducteur"
                action={
                  <span className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-[10px] font-medium whitespace-nowrap">
                    <Clock3 size={14} />
                    {episode.sequences.reduce(
                      (sum, item) => sum + (item.duration || 0),
                      0,
                    )}{" "}
                    min
                  </span>
                }
              >
                <p className="text-xs text-muted-foreground">
                  Glissez les poignées pour réordonner. Au clavier : espace,
                  flèches, espace. L’heure à côté de la durée est le début
                  cumulé depuis 00:00.
                </p>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  accessibility={{
                    announcements: {
                      onDragStart({ active }) {
                        return sequenceDragAnnouncement(
                          "start",
                          draggedTitle(active),
                        );
                      },
                      onDragOver({ active, over }) {
                        return sequenceDragAnnouncement(
                          "over",
                          draggedTitle(active),
                          over ? draggedTitle(over) : undefined,
                        );
                      },
                      onDragEnd({ active, over }) {
                        return sequenceDragAnnouncement(
                          "end",
                          draggedTitle(active),
                          over ? draggedTitle(over) : undefined,
                        );
                      },
                      onDragCancel({ active }) {
                        return sequenceDragAnnouncement(
                          "cancel",
                          draggedTitle(active),
                        );
                      },
                    },
                    screenReaderInstructions: sequenceDragInstructions,
                  }}
                  onDragEnd={(event) => void reorder(event)}
                >
                  <SortableContext
                    items={sequences.map((item) => item.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="my-5 divide-y">
                      {sequences.map((item, index) => (
                        <SortableSequence
                          key={item.id}
                          sequence={item}
                          start={starts[index]}
                          busy={sequenceBusy}
                          onEdit={() => setSequence(item)}
                          onRemove={() =>
                            undoDelete({
                              id: item.id,
                              path: "sequences/" + item.id,
                              message: "Séquence supprimée.",
                            })
                          }
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
                {!sequences.length && (
                  <Empty>
                    Ajoutez la première séquence pour donner le rythme.
                  </Empty>
                )}
                <Button
                  variant="outline"
                  disabled={sequenceBusy}
                  onClick={() => setSequence("new")}
                >
                  <Plus size={16} /> Ajouter une séquence
                </Button>
              </Panel>
              <Panel title="Les tâches de l’émission">
                <Tasks
                  state={state}
                  mutate={mutate}
                  undoDelete={undoDelete}
                  busy={isBusy}
                  tasks={episode.tasks}
                  emissionId={episode.id}
                />
              </Panel>
              <Panel title="Documents & ressources">
                <Docs
                  docs={episode.docs}
                  emissionId={episode.id}
                  mutate={mutate}
                  undoDelete={undoDelete}
                  busy={isBusy("docs")}
                />
              </Panel>
            </>
          ) : (
            <Panel title="Tout commence par une idée">
              <Empty>Créez votre première émission.</Empty>
            </Panel>
          )}
        </div>
      </div>
      {edit && (
        <Editor
          title={edit === "new" ? "Nouvelle émission" : "Modifier l’émission"}
          fields={fields.map((f) => ({
            ...f,
            value:
              edit === "new"
                ? f.name === "status"
                  ? "IDEA"
                  : ""
                : String(edit[f.name as keyof Episode] ?? ""),
          }))}
          onClose={() => setEdit(null)}
          onSave={(d) =>
            mutate(
              "emissions" + (edit === "new" ? "" : "/" + edit.id),
              edit === "new" ? "POST" : "PATCH",
              {
                ...d,
                number: d.number ? Number(d.number) : null,
                date: d.date || null,
                time: d.time || null,
              },
              "Émission enregistrée.",
            )
          }
        />
      )}
      {sequence && episode && (
        <Editor
          title={
            sequence === "new" ? "Nouvelle séquence" : "Modifier la séquence"
          }
          fields={seqFields.map((f) => ({
            ...f,
            value:
              sequence === "new"
                ? ""
                : String(sequence[f.name as keyof Sequence] ?? ""),
          }))}
          onClose={() => setSequence(null)}
          onSave={(d) =>
            mutate(
              "sequences" + (sequence === "new" ? "" : "/" + sequence.id),
              sequence === "new" ? "POST" : "PATCH",
              {
                ...d,
                emissionId: episode.id,
                duration: d.duration ? Number(d.duration) : null,
              },
              "Séquence enregistrée.",
            )
          }
        />
      )}
      {remove && (
        <Confirm
          title={"Supprimer « " + remove.title + " » ?"}
          description={remove.description}
          onClose={() => setRemove(null)}
          onConfirm={() =>
            mutate(remove.path, "DELETE", undefined, "Émission supprimée.")
          }
        />
      )}
      {confirmClear && episode && (
        <ConfirmDialog
          title="Retirer la validation ?"
          description={
            "Le fil conducteur de « Ép. " +
            (episode.number ?? "—") +
            " · " +
            episode.title +
            " » ne sera plus marqué comme validé. Le PDF ne pourra plus être téléchargé tant qu’un admin ne l’aura pas validé de nouveau."
          }
          confirmLabel="Retirer la validation"
          onClose={() => setConfirmClear(false)}
          onConfirm={() =>
            mutate(
              "emissions/" + episode.id,
              "PATCH",
              { fcValidated: false },
              "Validation retirée.",
            )
          }
        />
      )}
      {confirmValidate && episode && preview && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !emissionBusy) setConfirmValidate(false);
          }}
        >
          <DialogContent
            onEscapeKeyDown={(event) => {
              if (emissionBusy) event.preventDefault();
            }}
            onInteractOutside={(event) => {
              if (emissionBusy) event.preventDefault();
            }}
          >
            <DialogTitle className="pr-10 text-xl font-semibold">
              Valider le fil conducteur ?
            </DialogTitle>
            <DialogDescription className="mt-3 text-sm text-muted-foreground">
              Le fil conducteur de « Ép. {episode.number ?? "—"} ·{" "}
              {episode.title} » sera marqué comme validé et exportable en PDF.
            </DialogDescription>
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border bg-muted/20 p-3 text-xs">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-primary"
                checked={notifyDiscord}
                disabled={emissionBusy}
                onChange={(event) => setNotifyDiscord(event.target.checked)}
              />
              <span>
                <strong className="block font-medium text-foreground">
                  Prévenir l’équipe sur Discord
                </strong>
                <span className="mt-1 block whitespace-pre-wrap text-muted-foreground">
                  Salon : {preview.channel}
                </span>
                <span className="mt-2 block whitespace-pre-wrap text-muted-foreground">
                  Message privé à chaque membre actif : {preview.dm}
                </span>
                <span className="mt-2 block text-muted-foreground">
                  Le lien de Chronos est ajouté à la fin de chaque message.
                  Rien n’est envoyé si la case reste décochée.
                </span>
              </span>
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={emissionBusy}
                onClick={() => setConfirmValidate(false)}
              >
                Annuler
              </Button>
              <Button
                disabled={emissionBusy}
                onClick={async () => {
                  const ok = await mutate(
                    "emissions/" + episode.id,
                    "PATCH",
                    {
                      fcValidated: true,
                      notifyDiscord,
                    },
                    "Fil conducteur validé.",
                  );
                  if (ok) setConfirmValidate(false);
                }}
              >
                <ShieldCheck size={16} />{" "}
                {emissionBusy ? "Validation…" : "Valider le fil conducteur"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
