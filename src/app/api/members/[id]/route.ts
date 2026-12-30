import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import {
  adminMemberPatch,
  discordIdChangeAllowed,
  memberUpdateDecision,
  selfMemberPatch,
} from "@/lib/member-update";

export const PATCH = endpoint(async (req, id) => {
  if (!id) fail("Membre introuvable.", 404);
  const member = await actor(req);
  const body: unknown = await req.json();
  const decision = memberUpdateDecision({
    actorId: member.id,
    actorRole: member.role,
    targetId: id,
    body,
  });
  if (!decision.ok) fail(decision.message, decision.status);
  const data: {
    name?: string;
    color?: string;
    discordId?: string | null;
    role?: "ADMIN" | "MEMBER";
    active?: boolean;
  } = decision.admin
    ? adminMemberPatch.parse(body)
    : selfMemberPatch.parse(body);
  return db.$transaction(
    async (tx) => {
      const current = await tx.member.findUnique({
        where: { id },
        include: { user: true },
      });
      if (!current) fail("Membre introuvable.", 404);
      if (
        !discordIdChangeAllowed({
          hasLinkedUser: !!current.user,
          linkedDiscordId: current.user?.discordId ?? null,
          currentDiscordId: current.discordId,
          nextDiscordId: data.discordId,
        })
      )
        fail("Le compte Discord associé ne peut pas être remplacé ici.", 409);
      if (
        current.active &&
        current.role === "ADMIN" &&
        (data.active === false || data.role === "MEMBER") &&
        (await tx.member.count({ where: { active: true, role: "ADMIN" } })) <= 1
      )
        fail("Il faut garder au moins un admin", 409);
      return tx.member.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.color !== undefined ? { color: data.color } : {}),
          ...(data.discordId !== undefined ? { discordId: data.discordId } : {}),
          ...(decision.admin && data.role !== undefined
            ? { role: data.role }
            : {}),
          ...(decision.admin && data.active !== undefined
            ? { active: data.active }
            : {}),
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
});
export const DELETE = endpoint(async (req, id) => {
  await actor(req, true);
  return db.$transaction(
    async (tx) => {
      const current = await tx.member.findUnique({ where: { id } });
      if (
        current?.active &&
        current.role === "ADMIN" &&
        (await tx.member.count({ where: { active: true, role: "ADMIN" } })) <= 1
      )
        fail("Il faut garder au moins un admin", 409);
      return tx.member.delete({ where: { id } });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
});
