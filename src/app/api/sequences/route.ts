import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
export const GET = endpoint(async () => db.sequence.findMany());
export const POST = endpoint(async (req) => {
  await actor(req, false);
  const data = schemas.sequences.parse(await req.json());
  if (data.order === undefined)
    data.order = await db.sequence.count({
      where: { emissionId: data.emissionId },
    });
  return db.sequence.create({ data: { ...data, order: data.order! } });
});
