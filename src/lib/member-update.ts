import { z } from "zod";

const name = z.string().trim().min(1).max(500);
const color = z.string().regex(/^#[\da-fA-F]{6}$/);
const discordId = z
  .string()
  .regex(/^\d{5,25}$/)
  .nullable();

/** Champs qu’un membre peut écrire sur sa propre fiche. */
export const SELF_MEMBER_FIELDS = ["name", "color", "discordId"] as const;

/** Champs qu’un admin peut écrire, en plus du profil. */
export const ADMIN_MEMBER_FIELDS = [
  ...SELF_MEMBER_FIELDS,
  "role",
  "active",
] as const;

export const selfMemberPatch = z.object({
  name: name.optional(),
  color: color.optional(),
  discordId: discordId.optional(),
});

export const adminMemberPatch = selfMemberPatch.extend({
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
  active: z.boolean().optional(),
});

export type MemberUpdateDecision =
  | { ok: true; admin: boolean }
  | { ok: false; status: 403 | 400; message: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Liste blanche : un non-admin ne modifie que sa fiche, et jamais un rôle.
 * Un champ hors liste est refusé (403), pas ignoré.
 */
export function memberUpdateDecision(input: {
  actorId: string;
  actorRole: string;
  targetId: string;
  body: unknown;
}): MemberUpdateDecision {
  const admin = input.actorRole === "ADMIN";
  if (!admin && input.actorId !== input.targetId)
    return {
      ok: false,
      status: 403,
      message: "Vous ne pouvez modifier que votre fiche.",
    };
  if (!isPlainObject(input.body))
    return { ok: false, status: 400, message: "Données invalides." };
  const allowed = new Set<string>(admin ? ADMIN_MEMBER_FIELDS : SELF_MEMBER_FIELDS);
  const forbidden = Object.keys(input.body).filter((key) => !allowed.has(key));
  if (forbidden.length)
    return {
      ok: false,
      status: 403,
      message: admin
        ? "Ce champ ne peut pas être modifié."
        : "Action réservée aux admins.",
    };
  return { ok: true, admin };
}

/**
 * Un compte Discord déjà lié ne peut pas être remplacé par un autre identifiant.
 * On peut en revanche enregistrer l’identifiant du compte qui s’est authentifié,
 * ou renvoyer la valeur actuelle.
 */
export function discordIdChangeAllowed(input: {
  hasLinkedUser: boolean;
  linkedDiscordId: string | null;
  currentDiscordId: string | null;
  nextDiscordId: string | null | undefined;
}) {
  if (input.nextDiscordId === undefined) return true;
  if (!input.hasLinkedUser) return true;
  if (input.nextDiscordId === input.currentDiscordId) return true;
  return (
    input.nextDiscordId !== null &&
    input.nextDiscordId === input.linkedDiscordId
  );
}
