import { db } from "@/lib/db";
import { endpoint, actor, schemas, fail } from "@/lib/server";
import {
  WEBHOOK_RE,
  botConfigured,
  sendDm,
  sendWebhook,
} from "@/lib/discord";
import {
  appUrl,
  conductorDmKind,
  conductorValidatedChannelMessage,
  conductorValidatedDmMessage,
} from "@/lib/dm-targets";
import { z } from "zod";

export const PATCH = endpoint(async (req, id) => {
  const member = await actor(req);
  const { notifyDiscord, ...data } = schemas.emissions
    .partial()
    .extend({ notifyDiscord: z.boolean().optional() })
    .parse(await req.json());
  if (data.fcValidated !== undefined && member.role !== "ADMIN")
    fail("Seuls les admins peuvent valider le fil conducteur.", 403);
  const current = await db.emission.findUnique({ where: { id } });
  if (!current) fail("Émission introuvable.", 404);
  const updated = await db.emission.update({
    where: { id },
    data: {
      ...data,
      ...(data.fcValidated !== undefined
        ? { fcValidatedBy: data.fcValidated ? member.name : null }
        : {}),
    },
  });
  const justValidated =
    data.fcValidated === true && !current.fcValidated && notifyDiscord !== false;
  if (!justValidated) return updated;

  const url = appUrl();
  let channelSent = false;
  let channelError: string | null = null;
  const webhook = await db.setting.findUnique({
    where: { key: "discord_webhook_url" },
  });
  if (webhook?.value && WEBHOOK_RE.test(webhook.value)) {
    try {
      await sendWebhook(
        webhook.value,
        conductorValidatedChannelMessage(updated, url),
      );
      channelSent = true;
    } catch (e) {
      channelError = (e as Error).message;
    }
  }

  let dmSent = 0;
  let dmFailed = 0;
  let dmSkipped = 0;
  if (botConfigured()) {
    const activeMembers = await db.member.findMany({
      where: { active: true },
      orderBy: { createdAt: "asc" },
    });
    const dmContent = conductorValidatedDmMessage(updated, url);
    for (const m of activeMembers) {
      let status: "SENT" | "FAILED" | "SKIPPED" = "SENT";
      let detail: string | null = null;
      if (!m.discordId) {
        status = "SKIPPED";
        detail = "ID Discord non renseigné";
        dmSkipped++;
      } else {
        try {
          await sendDm(m.discordId, dmContent);
          dmSent++;
        } catch (e) {
          status = "FAILED";
          detail = (e as Error).message;
          dmFailed++;
        }
        if (activeMembers.length > 1)
          await new Promise((r) => setTimeout(r, 300));
      }
      await db.dmLog.create({
        data: { memberId: m.id, kind: conductorDmKind, status, detail },
      });
    }
  }

  return {
    ...updated,
    notifications: {
      channelSent,
      channelError,
      botConfigured: botConfigured(),
      dmSent,
      dmFailed,
      dmSkipped,
    },
  };
});

export const DELETE = endpoint(async (req, id) => {
  await actor(req, true);
  return db.emission.delete({ where: { id } });
});
