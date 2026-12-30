import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
export const PATCH = endpoint(async (req, id) => {
  const admin = await actor(req, true);
  const data = z
    .object({
      decision: z.enum(["APPROVED", "REJECTED"]),
      memberId: z.string().optional(),
    })
    .parse(await req.json());
  return db.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({ where: { id } });
      if (!user) fail("Demande introuvable.", 404);
      if (user.status !== "PENDING")
        fail("Cette demande a déjà été traitée.", 409);
      let memberId: string | null = null;
      if (data.decision === "APPROVED") {
        const existing = data.memberId
          ? await tx.member.findUnique({
              where: { id: data.memberId },
              include: { user: true },
            })
          : await tx.member.findUnique({
              where: { discordId: user.discordId },
              include: { user: true },
            });
        if (data.memberId && !existing) fail("Membre introuvable.", 404);
        if (existing) {
          if (
            existing.user ||
            (existing.discordId && existing.discordId !== user.discordId)
          )
            fail("Ce membre est déjà associé à un autre compte Discord.", 409);
          const member = await tx.member.update({
            where: { id: existing.id },
            data: { discordId: user.discordId, active: true },
          });
          memberId = member.id;
        } else {
          const member = await tx.member.create({
            data: { name: user.name, discordId: user.discordId },
          });
          memberId = member.id;
        }
      }
      const result = await tx.user.update({
        where: { id },
        data: {
          status: data.decision,
          memberId,
          approvedAt: new Date(),
          approvedBy: admin.name,
        },
      });
      if (data.decision === "REJECTED")
        await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.loginEvent.create({
        data: { userId: user.id, action: data.decision + " by " + admin.name },
      });
      return { id: result.id, status: result.status };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
});
