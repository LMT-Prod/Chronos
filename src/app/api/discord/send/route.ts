import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import { WEBHOOK_RE, sendWebhook } from "@/lib/discord";
import { HttpError } from "@/lib/http-error";
import { webhookMessageSchema } from "@/lib/webhook-message";

export const POST = endpoint(async (req) => {
  await actor(req, true);
  const { content } = webhookMessageSchema.parse(await req.json());
  const setting = await db.setting.findUnique({
    where: { key: "discord_webhook_url" },
  });
  if (!setting?.value || !WEBHOOK_RE.test(setting.value))
    fail("Configurez une URL de webhook Discord valide dans les réglages.");
  try {
    await sendWebhook(setting.value, content);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    fail((e as Error).message, 502);
  }
  return { success: true };
});
