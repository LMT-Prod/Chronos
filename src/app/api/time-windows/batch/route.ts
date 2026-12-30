import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { actor, endpoint, fail } from "@/lib/server";
import { rangesOverlap, timeWindowBatchSchema } from "@/lib/planning";

export const POST = endpoint(async (req) => {
  const member = await actor(req);
  const plan = timeWindowBatchSchema.parse(await req.json());
  const removed = new Set(plan.delete);
  if (plan.update.some((item) => removed.has(item.id)))
    fail("Une modification vise un créneau déjà supprimé.", 400);
  return db.$transaction(
    async (tx) => {
      const existing = await tx.timeWindow.findMany({
        where: { memberId: member.id },
      });
      const known = new Set(existing.map((window) => window.id));
      if (
        plan.delete.some((id) => !known.has(id)) ||
        plan.update.some((item) => !known.has(item.id))
      )
        fail("Créneau introuvable ou non modifiable.", 404);
      const rows = existing
        .filter((window) => !removed.has(window.id))
        .map((window) => {
          const update = plan.update.find((item) => item.id === window.id);
          return update ? { ...window, status: update.status } : window;
        });
      for (const created of plan.create) {
        if (
          rows.some(
            (window) =>
              window.date === created.date &&
              rangesOverlap(
                window.startMinute,
                window.endMinute,
                created.startMinute,
                created.endMinute,
              ),
          )
        )
          fail("Ce créneau chevauche une autre de vos disponibilités.", 409);
        rows.push({
          id: "pending",
          memberId: member.id,
          date: created.date,
          startMinute: created.startMinute,
          endMinute: created.endMinute,
          status: created.status,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      if (plan.delete.length)
        await tx.timeWindow.deleteMany({
          where: { id: { in: plan.delete }, memberId: member.id },
        });
      for (const update of plan.update)
        await tx.timeWindow.update({
          where: { id: update.id },
          data: { status: update.status },
        });
      for (const created of plan.create)
        await tx.timeWindow.create({
          data: { ...created, memberId: member.id },
        });
      // Toute l’équipe voit les plages (comme bootstrap). La réponse suffit
      // à remplacer la collection, sans recharger le reste.
      return tx.timeWindow.findMany();
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
});
