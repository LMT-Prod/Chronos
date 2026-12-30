import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { actor, endpoint, fail } from "@/lib/server";
import { timeWindowSchema } from "@/lib/planning";
export const PATCH = endpoint(async (req, id) => {
  const member = await actor(req);
  const data = timeWindowSchema.parse(await req.json());
  return db.$transaction(
    async (tx) => {
      const row = await tx.timeWindow.findUnique({ where: { id } });
      if (!row) fail("Créneau introuvable.", 404);
      if (row.memberId !== member.id)
        fail("Vous ne pouvez modifier que vos disponibilités.", 403);
      const overlap = await tx.timeWindow.findFirst({
        where: {
          id: { not: id },
          memberId: member.id,
          date: data.date,
          startMinute: { lt: data.endMinute },
          endMinute: { gt: data.startMinute },
        },
      });
      if (overlap)
        fail("Ce créneau chevauche une autre de vos disponibilités.", 409);
      return tx.timeWindow.update({ where: { id }, data });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
});
export const DELETE = endpoint(async (req, id) => {
  const member = await actor(req);
  const deleted = await db.timeWindow.deleteMany({
    where: { id, memberId: member.id },
  });
  if (!deleted.count) fail("Créneau introuvable ou non modifiable.", 404);
  return { success: true };
});
