import { db } from "@/lib/db";
import { endpoint, actor, fail, schemas } from "@/lib/server";
import { z } from "zod";
import {
  canEditPublication,
  publicationInclude,
  publicationOrder,
  resolveStatusUpdate,
} from "@/lib/publications";
const contentKeys = [
  "title",
  "content",
  "network",
  "publishDate",
  "publishTime",
  "ownerId",
  "emissionId",
  "media",
] as const;
export const PATCH = endpoint(async (req, id) => {
  const member = await actor(req);
  const { status, media, ...data } = schemas.publications
    .partial()
    .extend({ status: z.enum(publicationOrder).optional() })
    .parse(await req.json());
  const current = await db.publication.findUnique({ where: { id } });
  if (!current) fail("Publication introuvable.", 404);
  const admin = member.role === "ADMIN";
  const isOwner = current.ownerId === member.id;
  if (!canEditPublication({ isAdmin: admin, isOwner }))
    fail(
      "Seuls le responsable ou un admin peuvent modifier cette publication.",
      403,
    );
  const nextDate = "publishDate" in data ? data.publishDate : current.publishDate;
  const decision = resolveStatusUpdate({
    from: current.status,
    requested: status,
    touchesContent:
      contentKeys.some((key) => key !== "media" && key in data) ||
      media !== undefined,
    isAdmin: admin,
    isOwner,
    hasDate: !!nextDate,
  });
  if (!decision.ok) fail(decision.message, 403);
  const final = decision.status;
  const clearsValidation = ["DRAFT", "PREPARING", "REVIEW", "CANCELED"].includes(
    final,
  );
  return db.publication.update({
    where: { id },
    data: {
      ...data,
      status: final,
      ...(final === "VALIDATED"
        ? { validatedBy: member.name, validatedAt: new Date() }
        : clearsValidation
          ? { validatedBy: null, validatedAt: null }
          : {}),
      ...(media
        ? {
            media: {
              deleteMany: {},
              create: media.map((m, i) => ({
                ...m,
                label: m.label || null,
                order: i,
              })),
            },
          }
        : {}),
    },
    include: publicationInclude,
  });
});
export const DELETE = endpoint(async (req, id) => {
  const member = await actor(req);
  const current = await db.publication.findUnique({ where: { id } });
  if (!current) fail("Publication introuvable.", 404);
  if (member.role !== "ADMIN" && current.ownerId !== member.id)
    fail("Seuls le responsable ou un admin peuvent supprimer.", 403);
  await db.publication.delete({ where: { id } });
  return { success: true };
});
