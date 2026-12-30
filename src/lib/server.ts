import { sessionUser } from "./auth";
import { trustedMutation } from "./auth-security";
import { db } from "./db";
import { z } from "zod";
import { HttpError, publicErrorResponse } from "./http-error";
export { HttpError };
export function fail(message: string, status = 400): never {
  throw new HttpError(status, message);
}
export function endpoint(fn: (req: Request, id?: string) => Promise<unknown>) {
  return async (
    req: Request,
    context?: { params: Promise<{ id?: string }> },
  ) => {
    try {
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        !trustedMutation(req)
      )
        fail("Origine de la requête refusée.", 403);
      await actor(req);
      const id = (await context?.params)?.id;
      return Response.json(await fn(req, id));
    } catch (e) {
      return publicErrorResponse(e);
    }
  };
}
export async function actor(_req: Request, admin = false) {
  const user = await sessionUser();
  if (!user) fail("Connectez-vous avec Discord.", 401);
  if (user.status !== "APPROVED" || !user.member?.active)
    fail("Votre accès doit être validé par un admin.", 403);
  if (admin && user.member.role !== "ADMIN")
    fail("Action réservée aux admins.", 403);
  return user.member;
}
const text = z.string().trim().min(1).max(500);
const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (s) =>
      !Number.isNaN(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
    "Date invalide",
  )
  .nullable()
  .optional();
export const schemas = {
  members: z.object({
    name: text,
    role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
    color: z
      .string()
      .regex(/^#[\da-fA-F]{6}$/)
      .default("#f43f5e"),
    discordId: z
      .string()
      .regex(/^\d{5,25}$/)
      .nullable()
      .optional(),
    active: z.boolean().default(true),
  }),
  emissions: z.object({
    title: text,
    number: z.number().int().positive().nullable().optional(),
    date,
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable()
      .optional(),
    status: z
      .enum(["IDEA", "PREP", "READY", "RECORDED", "PUBLISHED"])
      .default("IDEA"),
    description: z.string().max(10000).nullable().optional(),
    fcValidated: z.boolean().optional(),
  }),
  tasks: z.object({
    title: text,
    emissionId: text.nullable().optional(),
    assigneeId: text.nullable().optional(),
    category: z.enum(["WRITE", "PREP", "PRODUCE"]).default("PREP"),
    status: z.enum(["TODO", "DOING", "DONE"]).default("TODO"),
    dueDate: date,
  }),
  sequences: z.object({
    emissionId: text,
    title: text,
    order: z.number().int().nonnegative().optional(),
    duration: z.number().int().min(0).max(1440).nullable().optional(),
    notes: z.string().max(10000).nullable().optional(),
  }),
  docs: z.object({
    emissionId: text.nullable().optional(),
    title: text,
    url: z
      .url()
      .refine(
        (s) => ["http:", "https:"].includes(new URL(s).protocol),
        "URL HTTP(S) requise",
      ),
    type: z.enum(["LINK", "DOC", "BRIEF", "ASSET"]).default("LINK"),
  }),
  publications: z.object({
    title: text,
    content: z.string().max(10000).nullable().optional(),
    network: z.enum([
      "INSTAGRAM",
      "TIKTOK",
      "YOUTUBE",
      "FACEBOOK",
      "X",
      "LINKEDIN",
      "DISCORD",
      "OTHER",
    ]),
    publishDate: date,
    publishTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable()
      .optional(),
    ownerId: text.nullable().optional(),
    emissionId: text.nullable().optional(),
    media: z
      .array(
        z.object({
          kind: z.enum(["IMAGE", "VIDEO", "THUMBNAIL", "LINK"]),
          label: z.string().trim().max(200).nullable().optional(),
          url: z
            .url()
            .refine(
              (s) => ["http:", "https:"].includes(new URL(s).protocol),
              "URL HTTP(S) requise",
            ),
        }),
      )
      .max(20)
      .optional(),
  }),
  publicationComments: z.object({ content: text }),
};
export async function bootstrap(req: Request) {
  const current = await actor(req);
  const [
    members,
    emissions,
    availability,
    settings,
    commonDocs,
    tasks,
    timeWindows,
    publications,
  ] = await Promise.all([
    db.member.findMany({ orderBy: { createdAt: "asc" } }),
    db.emission.findMany({
      include: {
        tasks: true,
        sequences: { orderBy: { order: "asc" } },
        docs: true,
      },
      orderBy: { number: "desc" },
    }),
    db.availability.findMany(),
    db.setting.findMany(),
    db.doc.findMany({ where: { emissionId: null } }),
    db.task.findMany(),
    db.timeWindow.findMany(),
    db.publication.findMany({
      include: {
        media: { orderBy: { order: "asc" } },
        comments: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { publishDate: "asc" },
    }),
  ]);
  return {
    currentMemberId: current.id,
    timeWindows,
    members,
    emissions,
    availability,
    settings: Object.fromEntries(
      settings
        .filter(
          (s) => current.role === "ADMIN" || s.key !== "discord_webhook_url",
        )
        .map((s) => [s.key, s.value]),
    ),
    commonDocs,
    tasks,
    publications,
  };
}
