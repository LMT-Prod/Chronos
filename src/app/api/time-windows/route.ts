import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { actor, endpoint, fail } from "@/lib/server";
import { timeWindowSchema } from "@/lib/planning";
export const POST = endpoint(async (req) => {
  const member = await actor(req);
  const data = timeWindowSchema.parse(await req.json());
  return db.$transaction(
    async (tx) => {
      const overlap = await tx.timeWindow.findFirst({
        where: {
          memberId: member.id,
          date: data.date,
          startMinute: { lt: data.endMinute },
          endMinute: { gt: data.startMinute },
        },
      });
      if (overlap)
        fail("Ce créneau chevauche une autre de vos disponibilités.", 409);
      return tx.timeWindow.create({ data: { ...data, memberId: member.id } });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
});
