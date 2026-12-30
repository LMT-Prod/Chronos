import { db } from "@/lib/db";
import { endpoint, actor, schemas } from "@/lib/server";
import { publicationInclude } from "@/lib/publications";
export const GET = endpoint(async (req) => {
  await actor(req);
  return db.publication.findMany({ include: publicationInclude });
});
// Toute publication nait en brouillon ; sans responsable indique, c'est le
// createur.
export const POST = endpoint(async (req) => {
  const member = await actor(req);
  const { media, ...rest } = schemas.publications.parse(await req.json());
  return db.publication.create({
    data: {
      ...rest,
      status: "DRAFT",
      ownerId: rest.ownerId ?? member.id,
      media: {
        create: (media ?? []).map((m, i) => ({
          ...m,
          label: m.label || null,
          order: i,
        })),
      },
    },
    include: publicationInclude,
  });
});
