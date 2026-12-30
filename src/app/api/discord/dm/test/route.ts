import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import { botConfigured, sendDm } from "@/lib/discord";
import { DISCORD_BOT_SETUP } from "@/lib/discord-limits";
import { HttpError } from "@/lib/http-error";

const TEST_MESSAGE =
  "🎙️ Chronos By LMT Media — le bot Discord fonctionne bien en message privé !";

export const POST = endpoint(async (req) => {
  const admin = await actor(req, true);
  if (!botConfigured())
    fail(DISCORD_BOT_SETUP);
  if (!admin.discordId)
    fail("Votre fiche membre n’a pas d’ID Discord renseigné.");
  try {
    await sendDm(admin.discordId, TEST_MESSAGE);
    await db.dmLog.create({
      data: { memberId: admin.id, kind: "TEST", status: "SENT", detail: null },
    });
    return { success: true };
  } catch (e) {
    if (e instanceof HttpError) throw e;
    const detail = (e as Error).message;
    await db.dmLog.create({
      data: { memberId: admin.id, kind: "TEST", status: "FAILED", detail },
    });
    fail(detail, 502);
  }
});
