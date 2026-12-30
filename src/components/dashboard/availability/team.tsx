import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dayKey, frenchDate, threshold } from "@/lib/dashboard-utils";
import {
  heatLevel,
  minuteLabel,
  presets,
  teamCell,
  teamRanges,
  type SlotSlice,
  type WindowSlice,
} from "@/lib/planning";
import type { Member } from "@/lib/types";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusMark, statusText } from "./status-mark";

const heatClass = {
  0: "bg-muted/50 text-muted-foreground",
  1: "bg-success/20 text-foreground",
  2: "bg-success/45 text-foreground",
  3: "bg-success text-success-foreground",
} as const;

function peopleLabel(count: number) {
  return count > 1 ? `${count} personnes` : `${count} personne`;
}

export function Heatmap({
  members,
  windows,
  legacy,
  days,
  selected,
  onSelect,
}: {
  members: Member[];
  windows: WindowSlice[];
  legacy: SlotSlice[];
  days: string[];
  selected: { date: string; slot: (typeof teamRanges)[number] } | null;
  onSelect: (date: string, slot: (typeof teamRanges)[number]) => void;
}) {
  const active = members.filter((member) => member.active);
  const minimum = threshold(active.length);
  return (
    <div className="overflow-x-auto">
      <div
        role="grid"
        aria-label="Disponibilités de l’équipe"
        className="min-w-[40rem]"
      >
        <div
          role="row"
          className="grid grid-cols-[7.5rem_repeat(7,minmax(0,1fr))]"
        >
          <div
            role="columnheader"
            className="sticky left-0 z-10 bg-card p-2 text-xs text-muted-foreground"
          >
            Tranche
          </div>
          {days.map((date) => (
            <div
              role="columnheader"
              key={date}
              className={cn(
                "p-2 text-center text-xs",
                date === dayKey() && "text-primary",
              )}
            >
              <span className="block capitalize text-muted-foreground">
                {frenchDate(date, "EEE")}
              </span>
              <span className="font-medium">{frenchDate(date, "d MMM")}</span>
            </div>
          ))}
        </div>
        {teamRanges.map((slot) => (
          <div
            role="row"
            key={slot}
            className="grid grid-cols-[7.5rem_repeat(7,minmax(0,1fr))] border-t"
          >
            <div
              role="rowheader"
              className="sticky left-0 z-10 bg-card p-2 text-xs"
            >
              <span className="block font-medium">{presets[slot].label}</span>
              <span className="text-muted-foreground">
                {minuteLabel(presets[slot].startMinute)}–
                {minuteLabel(presets[slot].endMinute)}
              </span>
            </div>
            {days.map((date) => {
              const cell = teamCell(members, windows, legacy, date, slot);
              const level = heatLevel(cell.yes, active.length, minimum);
              const reached = cell.yes >= minimum && active.length > 0;
              const current = selected?.date === date && selected.slot === slot;
              return (
                <div role="gridcell" key={date} className="p-1">
                  <button
                    type="button"
                    aria-pressed={current}
                    aria-label={`${presets[slot].label} ${frenchDate(date, "EEEE d MMMM")}, ${peopleLabel(cell.yes)} disponible${cell.yes > 1 ? "s" : ""} sur ${active.length}${reached ? ", seuil atteint" : ""}`}
                    className={cn(
                      "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-md px-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      heatClass[level],
                      current && "ring-2 ring-ring",
                    )}
                    onClick={() => onSelect(date, slot)}
                  >
                    <span>{cell.yes}</span>
                    <span className="text-[10px] font-normal">
                      {cell.yes > 1 ? "dispos" : "dispo"}
                    </span>
                    {reached && (
                      <span className="inline-flex items-center gap-0.5 text-[10px]">
                        <Star size={10} aria-hidden="true" />
                        seuil
                      </span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        <li className="inline-flex items-center gap-1">
          <i className={cn("size-3 rounded-sm", heatClass[0])} aria-hidden="true" />
          0
        </li>
        <li className="inline-flex items-center gap-1">
          <i className={cn("size-3 rounded-sm", heatClass[1])} aria-hidden="true" />
          en dessous du seuil
        </li>
        <li className="inline-flex items-center gap-1">
          <i className={cn("size-3 rounded-sm", heatClass[2])} aria-hidden="true" />
          seuil de {minimum} atteint
        </li>
        <li className="inline-flex items-center gap-1">
          <i className={cn("size-3 rounded-sm", heatClass[3])} aria-hidden="true" />
          toute l’équipe
        </li>
      </ul>
    </div>
  );
}

export function MemberList({
  members,
  windows,
  legacy,
  days,
  currentId,
  selected,
  onSelect,
  layout,
}: {
  members: Member[];
  windows: WindowSlice[];
  legacy: SlotSlice[];
  days: string[];
  currentId: string;
  selected: { date: string; slot: (typeof teamRanges)[number] } | null;
  onSelect: (date: string, slot: (typeof teamRanges)[number]) => void;
  layout: "cards" | "responsive";
}) {
  const active = members.filter((member) => member.active);
  if (!active.length)
    return (
      <EmptyState
        title="Aucun membre actif"
        description="Les disponibilités apparaîtront quand l’équipe sera renseignée."
      />
    );
  const cards = (
    <ul aria-label="Disponibilités par membre" className="grid gap-3">
      {active.map((member) => (
        <li key={member.id} className="rounded-lg border p-3">
          <p className="text-sm font-medium">
            {member.name}
            {member.id === currentId ? (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                Vous
              </span>
            ) : null}
          </p>
          <ul className="mt-2 grid gap-2">
            {days.map((date) => (
              <li key={date} className="grid gap-1 sm:grid-cols-[5.5rem_1fr]">
                <span className="text-xs capitalize text-muted-foreground">
                  {frenchDate(date, "EEE d MMM")}
                </span>
                <span className="flex flex-wrap gap-1">
                  {teamRanges.map((slot) => {
                    const cell = teamCell(members, windows, legacy, date, slot);
                    const person = cell.people.find(
                      (item) => item.memberId === member.id,
                    );
                    const status = person?.status ?? "ABSENT";
                    const current =
                      selected?.date === date && selected.slot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={current}
                        aria-label={`${member.name}, ${presets[slot].label} ${frenchDate(date, "EEEE d MMMM")}, ${statusText(status)}`}
                        className={cn(
                          "inline-flex min-h-11 items-center gap-1 rounded-md border px-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          current && "ring-2 ring-ring",
                        )}
                        onClick={() => onSelect(date, slot)}
                      >
                        <span>{presets[slot].label}</span>
                        <StatusMark status={status} />
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
  if (layout === "cards") return cards;
  return (
    <>
      <div className="lg:hidden">{cards}</div>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[48rem] border-collapse text-xs">
          <caption className="sr-only">Disponibilités par membre</caption>
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-card p-2 text-left">
                Membre
              </th>
              {days.map((date) => (
                <th key={date} className="p-2 font-medium">
                  <span className="block capitalize">
                    {frenchDate(date, "EEE")}
                  </span>
                  {frenchDate(date, "d MMM")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {active.map((member) => (
              <tr key={member.id} className="border-t">
                <th className="sticky left-0 z-10 bg-card p-2 text-left font-medium">
                  {member.name}
                  {member.id === currentId ? (
                    <span className="mt-1 block font-normal text-muted-foreground">
                      Vous
                    </span>
                  ) : null}
                </th>
                {days.map((date) => (
                  <td key={date} className="p-1 align-top">
                    <div className="grid gap-1">
                      {teamRanges.map((slot) => {
                        const cell = teamCell(
                          members,
                          windows,
                          legacy,
                          date,
                          slot,
                        );
                        const person = cell.people.find(
                          (item) => item.memberId === member.id,
                        );
                        const status = person?.status ?? "ABSENT";
                        return (
                          <button
                            key={slot}
                            type="button"
                            aria-label={`${member.name}, ${presets[slot].label} ${frenchDate(date, "EEEE d MMMM")}, ${statusText(status)}`}
                            className="flex min-h-11 items-center justify-between gap-1 rounded-md px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            onClick={() => onSelect(date, slot)}
                          >
                            <span className="text-muted-foreground">
                              {presets[slot].label}
                            </span>
                            <StatusMark status={status} />
                          </button>
                        );
                      })}
                    </div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function CellDetail({
  members,
  windows,
  legacy,
  currentId,
  date,
  slot,
  busy,
  onClaim,
  onOpenHours,
}: {
  members: Member[];
  windows: WindowSlice[];
  legacy: SlotSlice[];
  currentId: string;
  date: string;
  slot: (typeof teamRanges)[number];
  busy: boolean;
  onClaim: () => void;
  onOpenHours: () => void;
}) {
  const active = members.filter((member) => member.active);
  const cell = teamCell(members, windows, legacy, date, slot);
  const mine = cell.people.find((person) => person.memberId === currentId);
  const missing = cell.people.filter((person) => person.status !== "YES");
  return (
    <div className="mt-4 rounded-lg border p-3" aria-live="polite">
      <p className="text-sm font-medium">
        {frenchDate(date, "EEEE d MMM")} · {presets[slot].label}
        <span className="ml-2 font-normal text-muted-foreground">
          {minuteLabel(presets[slot].startMinute)}–
          {minuteLabel(presets[slot].endMinute)} · {cell.yes}/{active.length}{" "}
          dispos
        </span>
      </p>
      {missing.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">
          Il manque : {missing.map((person) => person.name).join(", ")}.
        </p>
      )}
      <ul className="mt-3 grid gap-1 sm:grid-cols-2">
        {cell.people.map((person) => (
          <li
            key={person.memberId}
            className="flex min-h-11 items-center justify-between gap-2 rounded-md px-1"
          >
            <span className="text-sm">
              {person.name}
              {person.memberId === currentId ? " (vous)" : ""}
            </span>
            <StatusMark status={person.status} />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        {mine && mine.status !== "YES" && (
          <Button type="button" disabled={busy} onClick={onClaim}>
            Me déclarer dispo sur cette tranche
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onOpenHours}>
          Plages horaires précises
        </Button>
      </div>
    </div>
  );
}
