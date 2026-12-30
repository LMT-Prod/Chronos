import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import { z } from "zod";
import { botConfigured, sendDm } from "@/lib/discord";
import { DISCORD_BOT_SETUP } from "@/lib/discord-limits";
import { DM_MAX_LENGTH } from "@/lib/dm-targets";
import { DM_PAYLOAD_MAX, deliverDmBatch } from "@/lib/dm-batch";

// Littéral requis par Next.js. Garder la même valeur que DM_ROUTE_MAX_DURATION.
export const maxDuration = 60;

export const POST = endpoint(async (req) => {
  await actor(req, true);
  if (!botConfigured())
    fail(DISCORD_BOT_SETUP);
  const { memberIds, content } = z
    .object({
      memberIds: z.array(z.string().min(1)).min(1).max(DM_PAYLOAD_MAX),
      content: z.string().trim().min(1).max(DM_MAX_LENGTH),
    })
    .strict()
    .parse(await req.json());
  const uniqueIds = [...new Set(memberIds)];
  const members = await db.member.findMany({
    where: { id: { in: uniqueIds } },
    orderBy: { createdAt: "asc" },
  });
  if (!members.length) fail("Aucun membre destinataire trouvé.", 404);
  return deliverDmBatch(
    members.map((member) => ({
      memberId: member.id,
      name: member.name,
      discordId: member.discordId,
      content,
    })),
    async (discordId, message) => {
      await sendDm(discordId, message);
    },
    {
      onResult: async (result) => {
        await db.dmLog.create({
          data: {
            memberId: result.memberId,
            kind: "CUSTOM",
            status: result.status,
            detail: result.detail,
          },
        });
      },
    },
  );
});
