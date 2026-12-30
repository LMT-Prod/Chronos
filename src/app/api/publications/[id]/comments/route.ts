import { db } from "@/lib/db";
import { endpoint, actor, fail, schemas } from "@/lib/server";
export const POST = endpoint(async (req, id) => {
  const member = await actor(req);
  const { content } = schemas.publicationComments.parse(await req.json());
  if (!(await db.publication.findUnique({ where: { id } })))
    fail("Publication introuvable.", 404);
  return db.publicationComment.create({
    data: {
      publicationId: id!,
      authorId: member.id,
      authorName: member.name,
      content,
    },
  });
});
