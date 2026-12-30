export type DragPhase = "start" | "over" | "end" | "cancel";

/**
 * Consignes lecteur d’écran de dnd-kit (`screenReaderInstructions.draggable`).
 * Le nom est au féminin : « une publication », « une séquence ».
 */
export function sortableDragInstructions(item: string) {
  return {
    draggable: `Pour saisir ${item}, appuyez sur Espace. Déplacez-la avec les flèches. Appuyez de nouveau sur Espace pour la déposer, ou sur Échap pour annuler.`,
  };
}

/** Annonces `accessibility.announcements` : saisie, survol, dépôt, annulation. */
export function sortableDragAnnouncement(
  label: string,
  phase: DragPhase,
  title: string,
  target?: string,
) {
  if (phase === "start") return `${label} saisie : ${title}.`;
  if (phase === "cancel") return `Déplacement annulé : ${title}.`;
  if (!target)
    return phase === "end" ? `Déplacement annulé : ${title}.` : "Aucune cible.";
  if (phase === "over") return `${title} au-dessus de ${target}.`;
  return `${title} déposée sur ${target}.`;
}
