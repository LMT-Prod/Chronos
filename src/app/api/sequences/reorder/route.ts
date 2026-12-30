import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import { z } from "zod";
export const POST = endpoint(async (req) => {
  await actor(req);
  const ids = z
    .array(z.string())
    .min(1)
    .parse(await req.json());
  if (new Set(ids).size !== ids.length) fail("Séquences dupliquées.");
  return db.$transaction(async (tx) => {
    const rows = await tx.sequence.findMany({ where: { id: { in: ids } } });
    if (
      rows.length !== ids.length ||
      new Set(rows.map((r) => r.emissionId)).size !== 1
    )
      fail("Séquences invalides.");
    if (
      (await tx.sequence.count({
        where: { emissionId: rows[0].emissionId },
      })) !== ids.length
    )
      fail("La liste doit contenir toutes les séquences.");
    return Promise.all(
      ids.map((id, order) =>
        tx.sequence.update({ where: { id }, data: { order } }),
      ),
    );
  });
});
