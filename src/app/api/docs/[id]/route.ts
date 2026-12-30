import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
export const PATCH = endpoint(async (req, id) => {
  await actor(req);
  const data = schemas.docs.partial().parse(await req.json());
  return db.doc.update({ where: { id }, data });
});
export const DELETE = endpoint(async (req, id) => {
  await actor(req);
  return db.doc.delete({ where: { id } });
});
