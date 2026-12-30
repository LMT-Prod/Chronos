import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
export const GET = endpoint(async () => db.task.findMany());
export const POST = endpoint(async (req) => {
  await actor(req, false);
  const data = schemas.tasks.parse(await req.json());
  return db.task.create({ data });
});
