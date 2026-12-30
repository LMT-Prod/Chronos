import { WEBHOOK_MAX_LENGTH } from "./discord-limits";
import type {
  Availability,
  Member,
  Publication,
  Task,
  TimeWindow,
} from "./types";
import { frenchDate, parisToday, sortedTasks } from "./dashboard-utils";

export { parisToday };

export const dmKindList = [
  "AVAILABILITY",
  "TASKS",
  "PUBLISH_REVIEW",
  "PUBLISH_DUE",
] as const;
export type DmKind = (typeof dmKindList)[number];
// Journal automatique à la validation du fil conducteur. Ce n'est pas un
// rappel envoyé depuis l'onglet Rappels : le mélanger à AVAILABILITY faussait
// la date du dernier rappel de disponibilités.
export const conductorDmKind = "CONDUCTOR_VALIDATED" as const;
export const dmLogKindLabels = {
  AVAILABILITY: "Disponibilités à renseigner",
  TASKS: "Tâches en attente",
  PUBLISH_REVIEW: "Publication à valider",
  PUBLISH_DUE: "Publication à paraître",
  CUSTOM: "Message personnalisé",
  TEST: "Message de test",
  CONDUCTOR_VALIDATED: "Fil conducteur validé",
} as const;
export const dmKinds: Record<DmKind, string> = {
  AVAILABILITY: dmLogKindLabels.AVAILABILITY,
  TASKS: dmLogKindLabels.TASKS,
  PUBLISH_REVIEW: dmLogKindLabels.PUBLISH_REVIEW,
  PUBLISH_DUE: dmLogKindLabels.PUBLISH_DUE,
};
export function latestSentAt(
  logs: { memberId: string; kind: string; createdAt: Date }[],
) {
  const last = new Map<string, Date>();
  for (const log of logs) {
    const key = log.memberId + "|" + log.kind;
    if (!last.has(key)) last.set(key, log.createdAt);
  }
  return last;
}
export const DM_MAX_LENGTH = 2000;

export type DmTarget = {
  memberId: string;
  kind: DmKind;
  label: string;
  count: number;
  content: string;
};
type EmissionLike = {
  id: string;
  title: string;
  number?: number | null;
  date?: string | null;
  time?: string | null;
  status: string;
};
export type DmSource = {
  members: Member[];
  emissions: EmissionLike[];
  availability: Availability[];
  timeWindows: TimeWindow[];
  tasks: Task[];
  publications: Publication[];
};
type Options = { today: string; appUrl: string };

// Jour calendaire Europe/Paris : l’arithmétique reste en UTC pour ne pas
// dépendre du fuseau du processus.
export const addDaysKey = (day: string, n: number) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + n))
    .toISOString()
    .slice(0, 10);
};
const appUrl = () =>
  (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
const clamp = (s: string) => (s.length > DM_MAX_LENGTH ? s.slice(0, DM_MAX_LENGTH - 1) + "…" : s);
const when = (date: string, time?: string | null) =>
  frenchDate(date, "EEEE d MMMM") + (time ? " à " + time : "");

export function availabilityTargets(
  { members, emissions, availability, timeWindows }: DmSource,
  { today, appUrl: url }: Options,
): DmTarget[] {
  const limit = addDaysKey(today, 30);
  const upcoming = emissions
    .filter(
      (e) =>
        !!e.date &&
        e.date >= today &&
        e.date <= limit &&
        ["PREP", "READY"].includes(e.status),
    )
    .sort((a, b) => a.date!.localeCompare(b.date!));
  if (!upcoming.length) return [];
  const hasSlot = new Set(availability.map((a) => a.memberId + "|" + a.date));
  const hasWindow = new Set(timeWindows.map((w) => w.memberId + "|" + w.date));
  const has = (memberId: string, date: string) =>
    hasSlot.has(memberId + "|" + date) || hasWindow.has(memberId + "|" + date);
  return members
    .filter((m) => m.active)
    .map((m) => {
      const missing = upcoming.filter((e) => !has(m.id, e.date!));
      const shown = missing.slice(0, 3);
      const more =
        missing.length > shown.length
          ? `\n_et ${missing.length - shown.length} autre(s) plus loin_`
          : "";
      return {
        memberId: m.id,
        kind: "AVAILABILITY" as const,
        label:
          missing.length === 1
            ? missing[0].title
            : `${missing.length} enregistrements`,
        count: missing.length,
        content: clamp(
          `Hey !\n\nPetit rappel : pense à renseigner tes disponibilités pour le prochain enregistrement sur Chronos.\n\n` +
            shown
              .map(
                (e) =>
                  `• ${e.title}${e.number ? " (ép. " + e.number + ")" : ""} — ${when(e.date!, e.time)}`,
              )
              .join("\n") +
            more +
            `\n\nCela permettra à l’équipe de déterminer une date qui convient au maximum de participants.\n\nMerci à toi !\n${url}`,
        ),
      };
    })
    .filter((t) => t.count > 0);
}

export function taskTargets(
  { members, tasks }: DmSource,
  { today, appUrl: url }: Options,
): DmTarget[] {
  const limit = addDaysKey(today, 14);
  const pending = sortedTasks(
    tasks.filter(
      (t) =>
        t.status !== "DONE" &&
        (!t.dueDate || t.dueDate <= limit),
    ),
  );
  return members
    .filter((m) => m.active)
    .map((m) => {
      const mine = pending.filter((t) => t.assigneeId === m.id);
      const shown = mine.slice(0, 8);
      const more =
        mine.length > shown.length ? `\n_et ${mine.length - shown.length} autre(s)_` : "";
      return {
        memberId: m.id,
        kind: "TASKS" as const,
        label: shown[0]?.title ?? "",
        count: mine.length,
        content: clamp(
          `Hey ${m.name.split(" ")[0]} !\n\nTu as ${mine.length === 1 ? "une tâche" : mine.length + " tâches"} en attente sur Chronos :\n\n` +
            shown
              .map(
                (t) =>
                  `• ${t.title}${t.dueDate ? " — " + frenchDate(t.dueDate, "d MMM") : ""}${t.dueDate && t.dueDate < today ? " (en retard)" : ""}`,
              )
              .join("\n") +
            more +
            `\n\nDès que c’est fait, passe-la en « Fait ». Merci à toi !\n${url}`,
        ),
      };
    })
    .filter((t) => t.count > 0);
}

export function publicationReviewTargets(
  { members, publications }: DmSource,
  { appUrl: url }: Options,
): DmTarget[] {
  const waiting = publications.filter((p) => p.status === "REVIEW");
  if (!waiting.length) return [];
  return members
    .filter((m) => m.active && m.role === "ADMIN")
    .map((m) => ({
      memberId: m.id,
      kind: "PUBLISH_REVIEW",
      label: `${waiting.length} publication${waiting.length > 1 ? "s" : ""}`,
      count: waiting.length,
      content: clamp(
        `Hey ${m.name.split(" ")[0]} !\n\n${waiting.length === 1 ? "Une publication attend" : waiting.length + " publications attendent"} ta validation sur Chronos :\n\n` +
          waiting
            .slice(0, 5)
            .map((p) => `• ${p.title}${p.publishDate ? " — " + frenchDate(p.publishDate, "d MMM") : ""}`)
            .join("\n") +
          `\n\nUn tour dans l’onglet Publications et tout roule. Merci à toi !\n${url}`,
      ),
    }));
}

export function publicationDueTargets(
  { members, publications }: DmSource,
  { today, appUrl: url }: Options,
): DmTarget[] {
  const limit = addDaysKey(today, 7);
  const due = publications.filter(
    (p) =>
      !!p.publishDate &&
      p.publishDate >= today &&
      p.publishDate <= limit &&
      ["VALIDATED", "SCHEDULED"].includes(p.status),
  );
  return members
    .filter((m) => m.active)
    .map((m) => {
      const mine = due.filter((p) => p.ownerId === m.id);
      return {
        memberId: m.id,
        kind: "PUBLISH_DUE" as const,
        label: mine[0]?.title ?? "",
        count: mine.length,
        content: clamp(
          `Hey ${m.name.split(" ")[0]} !\n\nPetit point publication : ${mine.length === 1 ? "cette publication arrive" : "ces publications arrivent"} sur Chronos.\n\n` +
            mine
              .map(
                (p) =>
                  `• ${p.title} — ${when(p.publishDate!, p.publishTime)}`,
              )
              .join("\n") +
            `\n\nTout est prêt de ton côté ? Merci à toi !\n${url}`,
        ),
      };
    })
    .filter((t) => t.count > 0);
}

export function conductorValidatedChannelMessage(
  emission: Pick<EmissionLike, "title" | "number" | "date" | "time">,
  url: string,
) {
  const name =
    (emission.number ? `Ép. ${emission.number} · ` : "") + emission.title;
  const scheduled = emission.date
    ? `\nEnregistrement prévu le ${when(emission.date, emission.time)}.`
    : "";
  return (
    `🎙️ **Le fil conducteur est là !**\n\n` +
    `Le fil conducteur de **${name}** vient d’être validé sur Chronos.${scheduled}\n\n` +
    `Pensez à consulter le fil conducteur et à renseigner vos disponibilités pour l’enregistrement !\n${url}`
  ).slice(0, WEBHOOK_MAX_LENGTH);
}

export function conductorValidatedDmMessage(
  emission: Pick<EmissionLike, "title" | "number" | "date" | "time">,
  url: string,
) {
  const name =
    (emission.number ? `Ép. ${emission.number} · ` : "") + emission.title;
  const scheduled = emission.date
    ? `\nEnregistrement prévu le ${when(emission.date, emission.time)}.`
    : "";
  return clamp(
    `Hey !\n\n` +
      `Le fil conducteur de **${name}** vient d’être validé sur Chronos.${scheduled}\n\n` +
      `Pense à mettre tes disponibilités car on va bientôt enregistrer !\n\n` +
      `Merci à toi !\n${url}`,
  );
}

/** Textes réellement envoyés, sans l’URL finale ajoutée par le serveur. */
export function conductorNotificationPreview(
  emission: Pick<EmissionLike, "title" | "number" | "date" | "time">,
) {
  return {
    channel: conductorValidatedChannelMessage(emission, "").replace(/\s+$/u, ""),
    dm: conductorValidatedDmMessage(emission, "").replace(/\s+$/u, ""),
  };
}

export function allTargets(source: DmSource, options: Options): DmTarget[] {
  return [
    ...availabilityTargets(source, options),
    ...taskTargets(source, options),
    ...publicationReviewTargets(source, options),
    ...publicationDueTargets(source, options),
  ];
}
export { appUrl };
