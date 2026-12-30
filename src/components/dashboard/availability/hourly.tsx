"use client";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { dayKey, frenchDate } from "@/lib/dashboard-utils";
import {
  commonWindows,
  minuteLabel,
  moveWindow,
  nudgeTimeWindow,
  planningKeyCommand,
  resizeWindow,
} from "@/lib/planning";
import { statusClass } from "@/lib/status";
import { availStatuses, type Member, type TimeWindow } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StatusMark } from "./status-mark";

const PIXEL_PER_MINUTE = 0.8;
type Draft = {
  id: string;
  date: string;
  startMinute: number;
  endMinute: number;
};
type Drag = {
  original: TimeWindow;
  mode: "move" | "start" | "end";
  x: number;
  y: number;
  draft: Draft;
  moved: boolean;
};

export function HourlyPlanner({
  windows,
  days,
  members,
  currentId,
  memberFilter,
  onFilter,
  busy,
  onEdit,
  onRemove,
  onPersist,
}: {
  windows: TimeWindow[];
  days: string[];
  members: Member[];
  currentId: string;
  memberFilter: string;
  onFilter: (id: string) => void;
  busy: boolean;
  onEdit: (
    window:
      | TimeWindow
      | { date: string; startMinute: number; endMinute: number; status: string },
  ) => void;
  onRemove: (window: TimeWindow) => void;
  onPersist: (
    window: TimeWindow,
    next: { date: string; startMinute: number; endMinute: number },
  ) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const drag = useRef<Drag | null>(null);
  const saving = useRef(false);
  const pendingFocus = useRef<string | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const active = members.filter((member) => member.active);
  const common = commonWindows(active, windows).filter((item) =>
    days.includes(item.date),
  );
  const events = windows.filter(
    (window) =>
      days.includes(window.date) &&
      (!memberFilter || window.memberId === memberFilter),
  );
  const selectedMembers = memberFilter
    ? active.filter((member) => member.id === memberFilter)
    : active;

  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 8 * 60 * PIXEL_PER_MINUTE;
  }, [days]);
  useEffect(() => {
    if (busy || !pendingFocus.current) return;
    const id = pendingFocus.current;
    pendingFocus.current = null;
    document.getElementById("time-slot-" + id)?.focus();
  }, [busy]);

  function begin(
    event: PointerEvent<HTMLButtonElement>,
    window: TimeWindow,
    mode: Drag["mode"],
  ) {
    if (window.memberId !== currentId || busy) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const initial = {
      id: window.id,
      date: window.date,
      startMinute: window.startMinute,
      endMinute: window.endMinute,
    };
    drag.current = {
      original: window,
      mode,
      x: event.clientX,
      y: event.clientY,
      draft: initial,
      moved: false,
    };
    setDraft(initial);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || !grid.current) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (Math.abs(dx) + Math.abs(dy) < 5) return;
    current.moved = true;
    const minutes = dy / PIXEL_PER_MINUTE;
    const range =
      current.mode === "move"
        ? moveWindow(
            current.original.startMinute,
            current.original.endMinute,
            minutes,
          )
        : resizeWindow(
            current.original.startMinute,
            current.original.endMinute,
            minutes,
            current.mode,
          );
    const columnWidth = grid.current.getBoundingClientRect().width / 7;
    const index = days.indexOf(current.original.date);
    const date =
      current.mode === "move"
        ? days[
            Math.max(0, Math.min(6, index + Math.round(dx / columnWidth)))
          ]
        : current.original.date;
    current.draft = { id: current.original.id, date, ...range };
    setDraft(current.draft);
  }
  async function end(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current) return;
    const current = drag.current;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    if (!current.moved) {
      setDraft(null);
      onEdit(current.original);
      return;
    }
    const changed =
      current.draft.date !== current.original.date ||
      current.draft.startMinute !== current.original.startMinute ||
      current.draft.endMinute !== current.original.endMinute;
    if (changed) await onPersist(current.original, current.draft);
    setDraft(null);
  }
  function cancel() {
    drag.current = null;
    setDraft(null);
  }
  function onSlotKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    window: TimeWindow,
  ) {
    if (window.memberId !== currentId || busy || saving.current || drag.current)
      return;
    const command = planningKeyCommand(event.key);
    if (!command) return;
    event.preventDefault();
    if (command === "edit") {
      onEdit(window);
      return;
    }
    if (command === "delete") {
      onRemove(window);
      return;
    }
    const next = nudgeTimeWindow(
      {
        date: window.date,
        startMinute: window.startMinute,
        endMinute: window.endMinute,
      },
      days,
      event.key as "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
      event.shiftKey,
    );
    if (!next) return;
    saving.current = true;
    pendingFocus.current = window.id;
    setDraft({ id: window.id, ...next });
    void onPersist(window, next).finally(() => {
      saving.current = false;
      setDraft(null);
    });
  }
  function scrollToNow() {
    if (!scroll.current) return;
    const hour = new Date().getHours();
    scroll.current.scrollTop = Math.max(0, hour - 1) * 60 * PIXEL_PER_MINUTE;
  }
  const mine = events.filter((window) => window.memberId === currentId);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-xs text-muted-foreground">
          Heures de Paris. Seuls vos créneaux sont modifiables. Glissez un bloc
          ou tirez ses bords. Double-clic sur une heure vide, ou « Ajouter un
          créneau », pour créer.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Afficher" className="min-w-44">
            <NativeSelect
              value={memberFilter}
              onChange={(event) => onFilter(event.target.value)}
            >
              <option value="">Toute l’équipe</option>
              {active.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                  {member.id === currentId ? " (vous)" : ""}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Button type="button" variant="outline" onClick={scrollToNow}>
            Maintenant
          </Button>
        </div>
      </div>
      <p id="planning-keyboard-help" className="sr-only">
        Entrée ou Espace ouvre le formulaire. Suppr demande la suppression.
        Flèche haut ou bas déplace de 15 minutes, gauche ou droite d’un jour.
        Majuscule avec flèche haut ou bas ajuste le début ou la fin.
      </p>
      <div
        ref={scroll}
        className="relative max-h-[70dvh] w-full max-w-full overflow-auto rounded-lg border"
        data-testid="time-calendar"
      >
        <div className="min-w-230">
          <div className="sticky top-0 z-20 grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))] border-b bg-card">
            <div className="sticky left-0 z-30 border-r bg-card p-3 text-[10px] text-muted-foreground">
              Heure
            </div>
            {days.map((date) => (
              <div
                key={date}
                className={cn(
                  "border-l px-2 py-3 text-center text-xs",
                  date === dayKey() && "bg-primary/10 text-primary",
                )}
              >
                <span className="block capitalize">{frenchDate(date, "EEE")}</span>
                <strong className="mt-1 block font-medium">
                  {frenchDate(date, "d MMM")}
                </strong>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-[3.5rem_minmax(0,1fr)]">
            <div
              className="sticky left-0 z-20 border-r bg-card"
              style={{ height: 1440 * PIXEL_PER_MINUTE }}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <span
                  key={hour}
                  className="absolute right-2 -translate-y-1/2 text-[10px] text-muted-foreground"
                  style={{ top: hour * 60 * PIXEL_PER_MINUTE + 7 }}
                >
                  {minuteLabel(hour * 60)}
                </span>
              ))}
            </div>
            <div
              ref={grid}
              className="relative grid grid-cols-7"
              style={{ height: 1440 * PIXEL_PER_MINUTE }}
            >
              {days.map((date) => (
                <div
                  key={date}
                  className="relative border-r last:border-r-0"
                  onDoubleClick={(event) => {
                    if (event.target !== event.currentTarget || busy) return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    const start = Math.min(
                      1410,
                      Math.max(
                        0,
                        Math.round(
                          (event.clientY - rect.top) / PIXEL_PER_MINUTE / 15,
                        ) * 15,
                      ),
                    );
                    onEdit({
                      date,
                      startMinute: start,
                      endMinute: Math.min(1440, start + 60),
                      status: "YES",
                    });
                  }}
                >
                  {Array.from({ length: 48 }, (_, index) => (
                    <div
                      key={index}
                      className={cn(
                        "pointer-events-none absolute w-full border-t",
                        index % 2
                          ? "border-dashed border-border/50"
                          : "border-border",
                      )}
                      style={{ top: index * 30 * PIXEL_PER_MINUTE }}
                    />
                  ))}
                  {common
                    .filter((item) => item.date === date)
                    .map((item) => (
                      <div
                        key={item.startMinute}
                        className="pointer-events-none absolute inset-x-0 border-y border-success/30 bg-success/15"
                        style={{
                          top: item.startMinute * PIXEL_PER_MINUTE,
                          height:
                            (item.endMinute - item.startMinute) *
                            PIXEL_PER_MINUTE,
                        }}
                      />
                    ))}
                </div>
              ))}
              {events.map((window) => {
                const current =
                  draft?.id === window.id ? { ...window, ...draft } : window;
                const member = active.find((item) => item.id === window.memberId);
                const column = days.indexOf(current.date);
                const lane = Math.max(
                  0,
                  selectedMembers.findIndex(
                    (item) => item.id === window.memberId,
                  ),
                );
                const laneCount = Math.max(1, selectedMembers.length);
                const own = window.memberId === currentId;
                const label =
                  availStatuses[window.status as keyof typeof availStatuses] ??
                  window.status;
                return (
                  <div
                    key={window.id}
                    data-testid={"time-window-" + window.id}
                    className={cn(
                      "absolute z-10 rounded-md border shadow-sm",
                      statusClass("availability", window.status, "surface"),
                      draft?.id === window.id && "z-30 ring-2 ring-ring",
                    )}
                    style={{
                      top: current.startMinute * PIXEL_PER_MINUTE,
                      height:
                        (current.endMinute - current.startMinute) *
                        PIXEL_PER_MINUTE,
                      left: `calc(${((column + lane / laneCount) / 7) * 100}% + 3px)`,
                      width: `calc(${100 / 7 / laneCount}% - 6px)`,
                    }}
                  >
                    {own && (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={"Avancer le début du créneau de " + member?.name}
                        className="absolute inset-x-0 -top-3 z-20 h-6 touch-none cursor-ns-resize border-b border-foreground/15 bg-foreground/10 hover:bg-foreground/20 [@media(pointer:coarse)]:-top-5 [@media(pointer:coarse)]:h-11"
                        disabled={busy}
                        onPointerDown={(event) => begin(event, window, "start")}
                        onPointerMove={move}
                        onPointerUp={end}
                        onPointerCancel={cancel}
                      />
                    )}
                    <button
                      id={"time-slot-" + window.id}
                      type="button"
                      aria-label={
                        own
                          ? `Déplacer le créneau de ${member?.name} ${minuteLabel(current.startMinute)}–${minuteLabel(current.endMinute)}, ${label}. Entrée pour modifier, Suppr pour supprimer.`
                          : `Créneau de ${member?.name} ${minuteLabel(current.startMinute)}–${minuteLabel(current.endMinute)}, ${label}, lecture seule`
                      }
                      aria-describedby={own ? "planning-keyboard-help" : undefined}
                      className={cn(
                        "absolute inset-0 flex touch-none flex-col items-start gap-0.5 overflow-hidden px-1.5 py-1 text-left text-[11px] leading-tight outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current",
                        own
                          ? "cursor-grab active:cursor-grabbing"
                          : "cursor-default",
                      )}
                      disabled={!own || busy}
                      onPointerDown={(event) => begin(event, window, "move")}
                      onPointerMove={move}
                      onPointerUp={end}
                      onPointerCancel={cancel}
                      onKeyDown={(event) => onSlotKeyDown(event, window)}
                    >
                      <span className="flex items-center gap-1 font-medium">
                        {own && <GripVertical size={12} aria-hidden="true" />}
                        <span className="truncate">{member?.name}</span>
                      </span>
                      <span>
                        {minuteLabel(current.startMinute)}–
                        {minuteLabel(current.endMinute)}
                      </span>
                      <StatusMark status={window.status} />
                    </button>
                    {own && (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={"Ajuster la fin du créneau de " + member?.name}
                        className="absolute inset-x-0 -bottom-3 z-20 h-6 touch-none cursor-ns-resize border-t border-foreground/15 bg-foreground/10 hover:bg-foreground/20 [@media(pointer:coarse)]:-bottom-5 [@media(pointer:coarse)]:h-11"
                        disabled={busy}
                        onPointerDown={(event) => begin(event, window, "end")}
                        onPointerMove={move}
                        onPointerUp={end}
                        onPointerCancel={cancel}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div aria-live="polite" className="mt-3 text-xs text-muted-foreground">
        {draft
          ? `Nouveau horaire : ${frenchDate(draft.date, "EEEE d MMM")} · ${minuteLabel(draft.startMinute)}–${minuteLabel(draft.endMinute)}`
          : "Entrée ouvre le créneau sélectionné. Suppr demande la suppression. Les boutons Modifier restent disponibles sous la grille."}
      </div>
      <div className="mt-4 grid gap-2 md:grid-cols-2">
        {mine.map((window) => (
          <div
            key={window.id}
            className="flex items-center gap-2 rounded-md border p-2"
          >
            <span className="min-w-0 flex-1 text-xs">
              <strong className="block font-medium">
                {frenchDate(window.date, "EEE d MMM")}
              </strong>
              <span className="mt-1 flex flex-wrap items-center gap-2">
                {minuteLabel(window.startMinute)}–{minuteLabel(window.endMinute)}
                <StatusMark status={window.status} />
              </span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Modifier le créneau ${frenchDate(window.date, "d MMM")} ${minuteLabel(window.startMinute)}`}
              onClick={() => onEdit(window)}
              disabled={busy}
            >
              <Pencil size={15} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Supprimer le créneau"
              onClick={() => onRemove(window)}
              disabled={busy}
            >
              <Trash2 size={15} />
            </Button>
          </div>
        ))}
      </div>
    </>
  );
}
