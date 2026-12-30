import type { Prisma } from "@prisma/client";

export const publicationInclude = {
  media: { orderBy: { order: "asc" } },
  comments: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.PublicationInclude;

export const publicationOrder = [
  "DRAFT",
  "PREPARING",
  "REVIEW",
  "VALIDATED",
  "SCHEDULED",
  "PUBLISHED",
  "CANCELED",
] as const;
export type PublicationStatus = (typeof publicationOrder)[number];

export type TransitionContext = {
  isAdmin: boolean;
  isOwner: boolean;
  hasDate?: boolean;
};

// Seul le responsable (owner) ou un admin modifie une publication : contenu,
// date, responsable, statut, y compris la programmation. Les autres membres
// approuvés peuvent la consulter et la commenter.
// La validation (REVIEW -> VALIDATED) et les retours en arrière depuis un
// statut déjà engagé restent réservés aux admins.
export function canEditPublication({
  isAdmin,
  isOwner,
}: Pick<TransitionContext, "isAdmin" | "isOwner">) {
  return isAdmin || isOwner;
}

export function canTransition(
  from: string,
  to: string,
  { isAdmin, isOwner, hasDate = true }: TransitionContext,
) {
  if (from === to) return false;
  const own = canEditPublication({ isAdmin, isOwner });
  switch (to) {
    case "DRAFT":
    case "PREPARING":
      if (["DRAFT", "PREPARING"].includes(from)) return own;
      if (from === "CANCELED") return own;
      return ["REVIEW", "VALIDATED", "SCHEDULED"].includes(from) && isAdmin;
    case "REVIEW":
      return ["DRAFT", "PREPARING", "VALIDATED", "SCHEDULED"].includes(from)
        ? own
        : false;
    case "VALIDATED":
      return from === "REVIEW" && isAdmin;
    case "SCHEDULED":
      return from === "VALIDATED" && hasDate && own;
    case "PUBLISHED":
      return ["VALIDATED", "SCHEDULED"].includes(from) && own;
    case "CANCELED":
      return !["PUBLISHED", "CANCELED"].includes(from) && own;
    default:
      return false;
  }
}
export function nextStatuses(
  from: string,
  context: TransitionContext,
): PublicationStatus[] {
  return publicationOrder.filter((s) => canTransition(from, s, context));
}
// Statuts qui supposent un contenu deja valide : une modification par un
// non-admin renvoie la publication en attente de validation.
export const validatedStatuses = ["VALIDATED", "SCHEDULED"];

/**
 * Statut résultant d’un PATCH. Une modification de contenu par un non-admin
 * sur une publication déjà validée ou programmée la renvoie en validation,
 * et un statut demandé en même temps (publier, programmer, annuler) est refusé.
 */
export function resolveStatusUpdate(input: {
  from: string;
  requested?: string;
  touchesContent: boolean;
  isAdmin: boolean;
  isOwner: boolean;
  hasDate: boolean;
}): { ok: true; status: string } | { ok: false; message: string } {
  const context: TransitionContext = {
    isAdmin: input.isAdmin,
    isOwner: input.isOwner,
    hasDate: input.hasDate,
  };
  const mustRevalidate =
    !input.isAdmin &&
    input.touchesContent &&
    validatedStatuses.includes(input.from);
  if (mustRevalidate) {
    if (input.requested && input.requested !== "REVIEW")
      return {
        ok: false,
        message: "Une modification renvoie la publication en validation.",
      };
    if (
      input.requested === "REVIEW" &&
      !canTransition(input.from, "REVIEW", context)
    )
      return { ok: false, message: "Changement de statut refusé." };
    return { ok: true, status: "REVIEW" };
  }
  if (input.requested) {
    if (!canTransition(input.from, input.requested, context))
      return { ok: false, message: "Changement de statut refusé." };
    return { ok: true, status: input.requested };
  }
  return { ok: true, status: input.from };
}
