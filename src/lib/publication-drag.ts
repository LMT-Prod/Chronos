import {
  sortableDragAnnouncement,
  sortableDragInstructions,
} from "@/lib/drag-a11y";
import {
  canEditPublication,
  canTransition,
  type TransitionContext,
} from "@/lib/publications";
import { publicationStatuses } from "@/lib/types";

export function canDragPublication(
  context: Pick<TransitionContext, "isAdmin" | "isOwner">,
) {
  return canEditPublication(context);
}

export function canDropOnStatus(
  from: string,
  to: string,
  context: TransitionContext,
) {
  if (from === to) return false;
  return canTransition(from, to, context);
}

export function statusDropLabel(status: string) {
  return (
    publicationStatuses[status as keyof typeof publicationStatuses] ?? status
  );
}

export const publicationDragInstructions =
  sortableDragInstructions("une publication");

export function publicationDragAnnouncement(
  phase: "start" | "over" | "end" | "cancel",
  title: string,
  target?: string,
) {
  return sortableDragAnnouncement("Publication", phase, title, target);
}
