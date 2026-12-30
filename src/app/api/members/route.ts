import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
export const GET = endpoint(async () => db.member.findMany());
export const POST = endpoint(async (req) => {
  await actor(req, true);
  const data = schemas.members.parse(await req.json());
  return db.member.create({ data });
});
