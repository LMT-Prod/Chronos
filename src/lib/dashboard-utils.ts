import { format, startOfWeek, addDays } from "date-fns";
import { fr } from "date-fns/locale";
import type { Task, Member, Availability } from "./types";

/** Jour calendaire Europe/Paris, indépendant du fuseau du navigateur ou du serveur. */
export function parisToday(now = new Date()) {
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function parisYearMonth(now = new Date()) {
  const [year, month] = parisToday(now).split("-").map(Number);
  return { year, month };
}

export function shiftParisMonth(year: number, month: number, delta: number) {
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1 };
}

export function parisMonthLabel(year: number, month: number) {
  const label = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, 1, 12)));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** 42 jours du mois, du lundi au dimanche, en clés YYYY-MM-DD. */
export function parisMonthDays(year: number, month: number) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7;
  const start = Date.UTC(year, month - 1, 1 - offset);
  return Array.from({ length: 42 }, (_, index) =>
    new Date(start + index * 86_400_000).toISOString().slice(0, 10),
  );
}

export function isCalendarDay(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const dayKey = (d = new Date()) => format(d, "yyyy-MM-dd");
export const frenchDate = (s: string, pattern = "EEEE d MMMM") =>
  format(new Date(s + "T12:00:00"), pattern, { locale: fr });

/** Un aperçu déjà modifié à la main n’est jamais remplacé. */
export function syncReminderDraft(
  current: string,
  lastGenerated: string,
  nextGenerated: string,
) {
  if (current !== lastGenerated)
    return { content: current, lastGenerated, replaced: false as const };
  return {
    content: nextGenerated,
    lastGenerated: nextGenerated,
    replaced: true as const,
  };
}
export const weekDays = (offset = 0) =>
  Array.from({ length: 7 }, (_, i) =>
    addDays(startOfWeek(new Date(), { weekStartsOn: 1 }), offset * 7 + i),
  );
export const threshold = (n: number) => Math.max(2, Math.ceil(n / 2));
export const initials = (s: string) =>
  s
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
export const overdue = (t: Task) =>
  !!t.dueDate && t.dueDate < dayKey() && t.status !== "DONE";
export const sortedTasks = (tasks: Task[]) =>
  [...tasks].sort(
    (a, b) =>
      Number(a.status === "DONE") - Number(b.status === "DONE") ||
      (a.dueDate || "9999").localeCompare(b.dueDate || "9999"),
  );
export function commonSlots(members: Member[], availability: Availability[]) {
  const active = members.filter((m) => m.active);
  const ids = new Set(active.map((m) => m.id));
  const counts = new Map<string, number>();
  for (const a of availability)
    if (a.status === "YES" && ids.has(a.memberId)) {
      const k = a.date + "|" + a.slot;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  return [...counts]
    .filter(([, n]) => n >= threshold(active.length))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, count]) => ({
      date: key.split("|")[0],
      slot: key.split("|")[1],
      count,
    }));
}
export const mention = (m: Member) =>
  m.discordId ? `<@${m.discordId}>` : `@${m.name}`;
export function reminder(
  tasks: Task[],
  members: Member[],
  today = parisToday(),
) {
  const pending = sortedTasks(tasks.filter((t) => t.status !== "DONE"));
  const groups = [
    ...members.map((m) => ({
      label: mention(m),
      tasks: pending.filter((t) => t.assigneeId === m.id),
    })),
    { label: "Non assignées", tasks: pending.filter((t) => !t.assigneeId) },
  ];
  return (
    `[Rappels Chronos By LMT Media — ${frenchDate(today, "d MMMM yyyy")}]\n\n` +
    groups
      .filter((g) => g.tasks.length)
      .map(
        (g) =>
          g.label +
          "\n" +
          g.tasks
            .map(
              (t) =>
                `• ${t.title}${t.dueDate ? " — " + frenchDate(t.dueDate, "d MMM") : ""}${t.dueDate && t.dueDate < today && t.status !== "DONE" ? " (en retard)" : ""}`,
            )
            .join("\n"),
      )
      .join("\n\n") +
    (pending.length ? "" : "Aucune tâche en attente.")
  );
}
