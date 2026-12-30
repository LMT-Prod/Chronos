import { addDays, format, startOfWeek } from "date-fns";

export const tabIds = [
  "apercu",
  "disponibilites",
  "emissions",
  "equipe",
  "rappels",
  "publications",
] as const;

export type TabId = (typeof tabIds)[number];

export const tabMeta: Record<TabId, { label: string; short: string }> = {
  apercu: { label: "Vue d’ensemble", short: "Aperçu" },
  disponibilites: { label: "Disponibilités", short: "Dispos" },
  emissions: { label: "Émissions", short: "Émissions" },
  equipe: { label: "Équipe", short: "Équipe" },
  rappels: { label: "Rappels", short: "Rappels" },
  publications: { label: "Publications", short: "Publis" },
};

/** L’accueil n’ajoute pas de paramètre : l’URL reste partageable et courte. */
export function tabHref(id: TabId) {
  return id === "apercu" ? "/" : `/?onglet=${id}`;
}

export type PublicationView = "tableau" | "calendrier" | "liste";

export function publicationViewFromParam(value: string | string[] | undefined): PublicationView {
  const id = Array.isArray(value) ? value[0] : value;
  if (id === "calendrier" || id === "liste") return id;
  return "tableau";
}

/** Lien profond vers une publication. La vue tableau reste implicite. */
export function publicationHref(id?: string, view?: PublicationView) {
  const params = new URLSearchParams();
  params.set("onglet", "publications");
  if (view && view !== "tableau") params.set("vue", view);
  if (id) params.set("publication", id);
  return "/?" + params.toString();
}

export type AvailabilityView = "equipe" | "lignes" | "horaire";

export function availabilityViewFromParam(
  value: string | string[] | undefined,
): AvailabilityView {
  const id = Array.isArray(value) ? value[0] : value;
  if (id === "lignes" || id === "horaire") return id;
  return "equipe";
}

export function currentMonday(now = new Date()) {
  return format(startOfWeek(now, { weekStartsOn: 1 }), "yyyy-MM-dd");
}

export function availabilityMondayFromParam(
  value: string | string[] | undefined,
  now = new Date(),
) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return currentMonday(now);
  const date = new Date(raw + "T12:00:00");
  if (Number.isNaN(date.getTime()) || format(date, "yyyy-MM-dd") !== raw)
    return currentMonday(now);
  return format(startOfWeek(date, { weekStartsOn: 1 }), "yyyy-MM-dd");
}

export function shiftMonday(monday: string, weeks: number) {
  return format(addDays(new Date(monday + "T12:00:00"), weeks * 7), "yyyy-MM-dd");
}

export function weekDatesFromMonday(monday: string) {
  const start = new Date(monday + "T12:00:00");
  return Array.from({ length: 7 }, (_, index) =>
    format(addDays(start, index), "yyyy-MM-dd"),
  );
}

/** La vue équipe et la semaine courante restent implicites. */
export function availabilityHref(
  view: AvailabilityView = "equipe",
  monday?: string,
  now = new Date(),
) {
  const params = new URLSearchParams();
  params.set("onglet", "disponibilites");
  if (view !== "equipe") params.set("vue", view);
  if (monday && monday !== currentMonday(now)) params.set("semaine", monday);
  return "/?" + params.toString();
}

export const taskFilters = ["moi", "tous", "retard"] as const;
export type TaskFilter = (typeof taskFilters)[number];

/** Absent ou inconnu : les tâches assignées à la personne connectée. */
export function taskFilterFromParam(
  value: string | string[] | undefined,
): TaskFilter {
  const id = Array.isArray(value) ? value[0] : value;
  return id === "tous" || id === "retard" || id === "moi" ? id : "moi";
}

/** Le filtre reste dans l’URL, y compris « moi », pour un lien partageable. */
export function tasksHref(filter: TaskFilter = "moi") {
  return `/?taches=${filter}#taches`;
}

export function emissionHref(id?: string) {
  const params = new URLSearchParams();
  params.set("onglet", "emissions");
  if (id) params.set("emission", id);
  return "/?" + params.toString();
}

export function tabFromParam(value: string | string[] | undefined): TabId {
  const id = Array.isArray(value) ? value[0] : value;
  return (tabIds as readonly string[]).includes(id ?? "")
    ? (id as TabId)
    : "apercu";
}

export const teamSections = ["membres", "acces"] as const;
export type TeamSection = (typeof teamSections)[number];

/** Accès n’est visible que pour un admin. Toute autre valeur retombe sur Membres. */
export function teamSectionFromParam(
  value: string | string[] | undefined,
  isAdmin: boolean,
): TeamSection {
  const id = Array.isArray(value) ? value[0] : value;
  return id === "acces" && isAdmin ? "acces" : "membres";
}

export function teamHref(section: TeamSection = "membres") {
  return section === "acces" ? "/?onglet=equipe&section=acces" : "/?onglet=equipe";
}
