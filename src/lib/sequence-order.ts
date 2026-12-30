export function reorderSequenceIds(
  ids: string[],
  activeId: string,
  overId: string,
) {
  if (activeId === overId) return null;
  const from = ids.indexOf(activeId);
  const to = ids.indexOf(overId);
  if (from < 0 || to < 0) return null;
  const next = ids.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

export function serverSequenceIds(sequences: { id: string; order: number }[]) {
  return [...sequences]
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((item) => item.id);
}

/** Ordre affiché : l’override s’il est une permutation des séquences connues. */
export function applySequenceOrder<T extends { id: string; order: number }>(
  sequences: T[],
  override: string[] | null,
) {
  const sorted = [...sequences].sort(
    (a, b) => a.order - b.order || a.id.localeCompare(b.id),
  );
  if (!override) return sorted;
  if (
    override.length !== sorted.length ||
    new Set(override).size !== override.length
  )
    return sorted;
  const byId = new Map(sorted.map((item) => [item.id, item]));
  const ordered: T[] = [];
  for (const [order, id] of override.entries()) {
    const item = byId.get(id);
    if (!item) return sorted;
    ordered.push({ ...item, order });
  }
  return ordered;
}

/**
 * Après un échec, on oublie l’override pour revenir à l’ordre serveur.
 * Après un succès, on le garde jusqu’à ce que le serveur ait rattrapé.
 */
export function dropSequenceOverride(
  serverIds: string[],
  override: string[] | null,
  failed: boolean,
) {
  if (!override || failed) return null;
  if (
    serverIds.length === override.length &&
    serverIds.every((id, index) => id === override[index])
  )
    return null;
  return override;
}

/** Heure de début cumulée, en heures et minutes, depuis 00:00. */
export function formatRunClock(totalMinutes: number) {
  const safe = Number.isFinite(totalMinutes)
    ? Math.max(0, Math.floor(totalMinutes))
    : 0;
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

/** Une durée absente ou nulle n’avance pas l’horloge. */
export function cumulativeStarts(durations: Array<number | null | undefined>) {
  let cursor = 0;
  return durations.map((duration) => {
    const label = formatRunClock(cursor);
    if (typeof duration === "number" && duration > 0) cursor += duration;
    return label;
  });
}
