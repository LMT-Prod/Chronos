import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
export const GET = endpoint(async () => db.doc.findMany());
export const POST = endpoint(async (req) => {
  await actor(req, false);
  const data = schemas.docs.parse(await req.json());
  return db.doc.create({ data });
});
