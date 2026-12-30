import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import { z } from "zod";
export const POST = endpoint(async (req) => {
  const member = await actor(req);
  const data = z
    .object({
      memberId: z.string(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      slot: z.enum(["MATIN", "APRES_MIDI", "SOIR"]),
      status: z.enum(["YES", "MAYBE", "NO"]),
    })
    .parse(await req.json());
  if (data.memberId !== member.id)
    fail("Vous ne pouvez modifier que vos disponibilités.", 403);
  return db.availability.upsert({
    where: {
      memberId_date_slot: {
        memberId: data.memberId,
        date: data.date,
        slot: data.slot,
      },
    },
    create: data,
    update: { status: data.status },
  });
});
export const DELETE = endpoint(async (req) => {
  const member = await actor(req);
  const { id } = z.object({ id: z.string() }).parse(await req.json());
  const item = await db.availability.findUnique({ where: { id } });
  if (!item) fail("Disponibilité introuvable.", 404);
  if (item.memberId !== member.id)
    fail("Vous ne pouvez modifier que vos disponibilités.", 403);
  return db.availability.delete({ where: { id } });
});
