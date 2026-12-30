import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
export const DELETE = endpoint(async (req, id) => {
  const member = await actor(req);
  const comment = await db.publicationComment.findUnique({ where: { id } });
  if (!comment) fail("Commentaire introuvable.", 404);
  if (member.role !== "ADMIN" && comment.authorId !== member.id)
    fail("Seuls l’auteur ou un admin peuvent supprimer.", 403);
  await db.publicationComment.delete({ where: { id } });
  return { success: true };
});
