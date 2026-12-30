import {
  sortableDragAnnouncement,
  sortableDragInstructions,
  type DragPhase,
} from "@/lib/drag-a11y";

export const sequenceDragInstructions = sortableDragInstructions("une séquence");

export function sequenceDragAnnouncement(
  phase: DragPhase,
  title: string,
  target?: string,
) {
  return sortableDragAnnouncement("Séquence", phase, title, target);
}
