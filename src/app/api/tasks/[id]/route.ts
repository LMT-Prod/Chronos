import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
export const PATCH = endpoint(async (req, id) => {
  await actor(req);
  const data = schemas.tasks.partial().parse(await req.json());
  return db.task.update({ where: { id }, data });
});
export const DELETE = endpoint(async (req, id) => {
  await actor(req);
  return db.task.delete({ where: { id } });
});
