import { db } from "@/lib/db";
import { endpoint, actor } from "@/lib/server";
import { z } from "zod";
export const GET = endpoint(async (req) => {
  await actor(req, true);
  return Object.fromEntries(
    (await db.setting.findMany()).map((s) => [s.key, s.value]),
  );
});
export const POST = endpoint(async (req) => {
  await actor(req, true);
  const entries = z
    .object({
      discord_webhook_url: z
        .string()
        .max(2000)
        .refine(
          (s) =>
            !s ||
            /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_-]+$/.test(
              s,
            ),
          "URL de webhook Discord invalide",
        )
        .optional(),
      discord_channel_name: z.string().max(100).optional(),
    })
    .strict()
    .parse(await req.json());
  return db.$transaction(
    Object.entries(entries).map(([key, value]) =>
      db.setting.upsert({
        where: { key },
        create: { key, value: value! },
        update: { value },
      }),
    ),
  );
});
