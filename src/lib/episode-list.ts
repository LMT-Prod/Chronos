export type EpisodeSort = "date-asc" | "date-desc";

type Dated = {
  date: string | null;
  time?: string | null;
  number: number | null;
  title: string;
};

/** Les émissions sans date restent en dernier, quel que soit le sens. */
export function sortEpisodesByDate<T extends Dated>(
  episodes: T[],
  direction: EpisodeSort,
) {
  const factor = direction === "date-asc" ? 1 : -1;
  const missing = direction === "date-asc" ? "9999-99-99" : "0000-00-00";
  return [...episodes].sort((a, b) => {
    const aKey = a.date ? a.date + "T" + (a.time || "99:99") : missing;
    const bKey = b.date ? b.date + "T" + (b.time || "99:99") : missing;
    const byDate = aKey.localeCompare(bKey);
    if (byDate) return byDate * factor;
    const byNumber = (a.number ?? 9999) - (b.number ?? 9999);
    if (byNumber) return byNumber;
    return a.title.localeCompare(b.title, "fr");
  });
}

export function episodeMatchesQuery(
  episode: { title: string; number: number | null; description?: string | null },
  query: string,
) {
  const needle = query.trim().toLocaleLowerCase("fr");
  if (!needle) return true;
  return [episode.title, episode.number?.toString() ?? "", episode.description ?? ""]
    .join("\n")
    .toLocaleLowerCase("fr")
    .includes(needle);
}

/**
 * Cascades Prisma de Emission : Sequence, Task et Doc partent avec elle.
 * Publication.emission est onDelete: SetNull : la publication reste.
 */
export const emissionDeletionNotice =
  "Les séquences du fil conducteur, les tâches et les documents liés sont supprimés avec l’émission. Les publications qui y étaient liées restent dans le planning, sans émission rattachée.";
