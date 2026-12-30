"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Editor, Panel, type Props } from "../shared";
import { dayKey, frenchDate, threshold } from "@/lib/dashboard-utils";
import {
  availabilityHref,
  availabilityMondayFromParam,
  availabilityViewFromParam,
  currentMonday,
  shiftMonday,
  weekDatesFromMonday,
  type AvailabilityView,
} from "@/lib/navigation";
import {
  copyWeekPlan,
  declarePreset,
  minuteLabel,
  parseTime,
  presetCoverage,
  presetPlan,
  presets,
  teamCell,
  teamRanges,
  type PresetId,
  type WindowPlan,
} from "@/lib/planning";
import { availStatuses, type TimeWindow } from "@/lib/types";
import { CellDetail, Heatmap, MemberList } from "./team";
import { HourlyPlanner } from "./hourly";
import { QuickEntry } from "./quick";

type SlotDraft =
  | TimeWindow
  | { date: string; startMinute: number; endMinute: number; status: string };

export function Availability({
  state,
  currentId,
  mutate,
  undoDelete,
  busy: isBusy,
  view: viewParam,
  week: weekParam,
}: Props & { view?: string; week?: string }) {
  const busy = isBusy("time-windows");
  const router = useRouter();
  const view = availabilityViewFromParam(viewParam);
  const monday = availabilityMondayFromParam(weekParam);
  const days = weekDatesFromMonday(monday);
  const members = state.members.filter((member) => member.active);
  const windows = state.timeWindows || [];
  const legacy = state.availability;
  const minimum = threshold(members.length);
  const [memberFilter, setMemberFilter] = useState(currentId);
  const [edit, setEdit] = useState<SlotDraft | null>(null);
  const [replaceDate, setReplaceDate] = useState<string | null>(null);
  const [selected, setSelected] = useState<{
    date: string;
    slot: (typeof teamRanges)[number];
  } | null>(null);

  useEffect(() => {
    if (weekParam && weekParam !== monday)
      router.replace(availabilityHref(view, monday), { scroll: false });
  }, [weekParam, monday, view, router]);
  const visibleSelection =
    selected && days.includes(selected.date) ? selected : null;

  function push(next: { view?: AvailabilityView; monday?: string }) {
    router.push(
      availabilityHref(next.view ?? view, next.monday ?? monday),
      { scroll: false },
    );
  }
  async function apply(plan: WindowPlan, notice = "Disponibilités enregistrées.") {
    if (!plan.create.length && !plan.update.length && !plan.delete.length)
      return false;
    return mutate(
      "time-windows/batch",
      "POST",
      {
        create: plan.create,
        update: plan.update,
        delete: plan.delete,
      },
      notice,
    );
  }
  function onPreset(date: string, preset: PresetId) {
    if (
      preset !== "JOURNEE" &&
      presetCoverage(windows, currentId, date, preset) === "CUSTOM"
    ) {
      push({ view: "horaire" });
      return;
    }
    const plan = presetPlan(windows, currentId, date, preset);
    if (plan.needsReplace) {
      setReplaceDate(date);
      return;
    }
    if (plan.blocked) {
      toast.error(plan.blocked);
      return;
    }
    void apply(plan);
  }
  async function copyWeek(direction: -1 | 1) {
    const sourceMonday = direction === -1 ? shiftMonday(monday, -1) : monday;
    const targetMonday = direction === -1 ? monday : shiftMonday(monday, 1);
    const result = copyWeekPlan(
      windows,
      currentId,
      weekDatesFromMonday(sourceMonday),
      weekDatesFromMonday(targetMonday),
    );
    if (!result.copied) {
      toast(
        result.skipped
          ? `Ces créneaux existent déjà sur la semaine cible.`
          : "Aucun créneau à copier.",
      );
      return;
    }
    const ok = await apply(
      {
        create: result.create,
        update: [],
        delete: [],
      },
      "Semaine copiée.",
    );
    if (ok && result.skipped)
      toast(
        `${result.skipped}\u00A0créneau${result.skipped > 1 ? "x" : ""} déjà présent${result.skipped > 1 ? "s" : ""}, non recopié${result.skipped > 1 ? "s" : ""}.`,
      );
  }
  async function persistWindow(
    window: TimeWindow,
    next: { date: string; startMinute: number; endMinute: number },
  ) {
    if (
      next.date === window.date &&
      next.startMinute === window.startMinute &&
      next.endMinute === window.endMinute
    )
      return;
    await mutate(
      "time-windows/" + window.id,
      "PATCH",
      {
        date: next.date,
        startMinute: next.startMinute,
        endMinute: next.endMinute,
        status: window.status,
      },
      "Plage déplacée.",
    );
  }
  const commons = days.flatMap((date) =>
    teamRanges
      .map((slot) => ({
        date,
        slot,
        cell: teamCell(members, windows, legacy, date, slot),
      }))
      .filter((item) => item.cell.yes >= minimum),
  );
  const rangeLabel = `${frenchDate(days[0], "d MMMM")} — ${frenchDate(days[6], "d MMMM yyyy")}`;

  function teamTools(heatmap: boolean) {
    return (
      <>
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-success/25 bg-success/10 p-4">
          <CalendarCheck size={21} className="shrink-0 text-success" />
          <div className="min-w-0 flex-1">
            <strong className="text-xs font-semibold text-success">
              Créneaux communs · {minimum} personnes minimum
            </strong>
            {commons.length ? (
              <ul className="mt-2 grid gap-1">
                {commons.map((item) => (
                  <li key={item.date + item.slot}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-1 text-left text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() =>
                        setSelected({ date: item.date, slot: item.slot })
                      }
                    >
                      <span>
                        {frenchDate(item.date, "EEE d MMM")} ·{" "}
                        {presets[item.slot].label}
                      </span>
                      <span className="font-medium text-success">
                        {item.cell.yes}/{members.length}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={CalendarCheck}
                title="Aucun créneau commun cette semaine"
                description="Le nombre sur chaque case indique combien de membres sont disponibles. Le seuil est la moitié de l’équipe, au minimum 2."
              />
            )}
          </div>
        </div>
        <Panel title={rangeLabel}>
          {heatmap ? (
            <>
              <div className="hidden lg:block">
                <Heatmap
                  members={members}
                  windows={windows}
                  legacy={legacy}
                  days={days}
                  selected={visibleSelection}
                  onSelect={(date, slot) => setSelected({ date, slot })}
                />
              </div>
              <div className="lg:hidden">
                <MemberList
                  layout="cards"
                  members={members}
                  windows={windows}
                  legacy={legacy}
                  days={days}
                  currentId={currentId}
                  selected={visibleSelection}
                  onSelect={(date, slot) => setSelected({ date, slot })}
                />
              </div>
            </>
          ) : (
            <MemberList
              layout="responsive"
              members={members}
              windows={windows}
              legacy={legacy}
              days={days}
              currentId={currentId}
              selected={visibleSelection}
              onSelect={(date, slot) => setSelected({ date, slot })}
            />
          )}
          {visibleSelection ? (
            <CellDetail
              members={members}
              windows={windows}
              legacy={legacy}
              currentId={currentId}
              date={visibleSelection.date}
              slot={visibleSelection.slot}
              busy={busy}
              onClaim={() => {
                const plan = declarePreset(
                  windows,
                  currentId,
                  visibleSelection.date,
                  visibleSelection.slot,
                );
                if (plan.blocked) {
                  toast.error(plan.blocked);
                  return;
                }
                void apply(plan);
              }}
              onOpenHours={() => push({ view: "horaire" })}
            />
          ) : (
            <EmptyState
              title="Choisissez une tranche"
              description="Le détail indique qui est disponible, qui hésite et qui manque. Le statut est écrit à côté de son icône."
            />
          )}
        </Panel>
        <Panel title="Ma saisie">
          {busy && (
            <div
              role="status"
              className="mb-3 flex items-center gap-2 text-xs text-muted-foreground"
            >
              <Skeleton className="h-3 w-16" />
              Enregistrement…
            </div>
          )}
          <QuickEntry
            windows={windows}
            currentId={currentId}
            days={days}
            busy={busy}
            onPreset={onPreset}
            onCopyPrevious={() => void copyWeek(-1)}
            onCopyNext={() => void copyWeek(1)}
          />
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="À chacun son rythme."
        description="La vue équipe montre combien de personnes sont libres. La saisie rapide pose un matin, un après-midi, un soir ou une journée. Le planning horaire règle les quarts d’heure."
        action={
          <Button
            disabled={busy}
            onClick={() =>
              setEdit({
                date: days.includes(dayKey()) ? dayKey() : days[0],
                startMinute: 18 * 60,
                endMinute: 20 * 60,
                status: "YES",
              })
            }
          >
            <Plus size={16} /> Ajouter un créneau
          </Button>
        }
      />
      <Tabs
        value={view}
        onValueChange={(value) => push({ view: value as AvailabilityView })}
      >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <TabsList aria-label="Vue des disponibilités">
            <TabsTrigger value="equipe">Équipe</TabsTrigger>
            <TabsTrigger value="lignes">Par membre</TabsTrigger>
            <TabsTrigger value="horaire">Plages horaires</TabsTrigger>
          </TabsList>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Semaine précédente"
            onClick={() => push({ monday: shiftMonday(monday, -1) })}
          >
            <ChevronLeft size={17} />
          </Button>
          <Button variant="outline" onClick={() => push({ monday: currentMonday() })}>
            Aujourd’hui
          </Button>
          <p className="text-center text-xs">
            {frenchDate(days[0], "d MMM")} – {frenchDate(days[6], "d MMM")}
          </p>
          <Button
            variant="outline"
            size="icon"
            aria-label="Semaine suivante"
            onClick={() => push({ monday: shiftMonday(monday, 1) })}
          >
            <ChevronRight size={17} />
          </Button>
        </div>
      </div>
        <TabsContent value="equipe">{teamTools(true)}</TabsContent>
        <TabsContent value="lignes">{teamTools(false)}</TabsContent>
        <TabsContent value="horaire">
          <Panel title={rangeLabel}>
            <HourlyPlanner
              windows={windows}
              days={days}
              members={state.members}
              currentId={currentId}
              memberFilter={memberFilter}
              onFilter={setMemberFilter}
              busy={busy}
              onEdit={setEdit}
              onRemove={(window) =>
                undoDelete({
                  id: window.id,
                  path: "time-windows/" + window.id,
                  message: "Plage supprimée.",
                })
              }
              onPersist={persistWindow}
            />
          </Panel>
        </TabsContent>
      </Tabs>
      {edit && (
        <Editor
          title={"id" in edit ? "Modifier le créneau" : "Nouveau créneau"}
          fields={[
            {
              name: "date",
              label: "Date",
              type: "date",
              required: true,
              value: edit.date,
            },
            {
              name: "start",
              label: "Début",
              type: "time",
              required: true,
              value: minuteLabel(edit.startMinute),
            },
            {
              name: "end",
              label: "Fin (24:00 = minuit en fin de journée)",
              required: true,
              value: minuteLabel(edit.endMinute),
            },
            {
              name: "status",
              label: "Disponibilité",
              options: availStatuses,
              value: edit.status,
            },
          ]}
          onClose={() => setEdit(null)}
          onSave={async (data) => {
            if (
              !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.start) ||
              !/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(data.end)
            ) {
              toast.error("Utilisez le format HH:mm (24:00 autorisé en fin).");
              return false;
            }
            return mutate(
              "time-windows" + ("id" in edit ? "/" + edit.id : ""),
              "id" in edit ? "PATCH" : "POST",
              {
                date: data.date,
                startMinute: parseTime(data.start),
                endMinute: parseTime(data.end),
                status: data.status,
              },
              "Plage enregistrée.",
            );
          }}
        />
      )}
      {replaceDate && (
        <ConfirmDialog
          title="Remplacer les plages de cette journée ?"
          description="Les horaires déjà saisis ce jour-là seront remplacés par une journée entière, de 00:00 à 24:00, marquée Dispo."
          confirmLabel="Remplacer"
          destructive
          onClose={() => setReplaceDate(null)}
          onConfirm={() =>
            apply(
              presetPlan(windows, currentId, replaceDate, "JOURNEE", true),
              "Journée remplacée.",
            )
          }
        />
      )}
    </>
  );
}
