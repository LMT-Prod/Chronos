import { db } from "@/lib/db";
import { endpoint, actor, schemas, fail } from "@/lib/server";
export const GET = endpoint(async () => db.emission.findMany());
export const POST = endpoint(async (req) => {
  await actor(req, false);
  const data = schemas.emissions.parse(await req.json());
  if (data.fcValidated) fail("Validez le fil conducteur après création.");
  return db.emission.create({ data });
});
