import { db } from "@/lib/db";
import { endpoint, actor, fail } from "@/lib/server";
import { z } from "zod";
import {
  allTargets,
  appUrl,
  dmKindList,
  parisToday,
} from "@/lib/dm-targets";
import { botConfigured, sendDm } from "@/lib/discord";
import { DISCORD_BOT_SETUP } from "@/lib/discord-limits";
import { DM_PAYLOAD_MAX, deliverDmBatch } from "@/lib/dm-batch";

// Littéral requis par Next.js. Garder la même valeur que DM_ROUTE_MAX_DURATION.
export const maxDuration = 60;

export const POST = endpoint(async (req) => {
  await actor(req, true);
  if (!botConfigured())
    fail(DISCORD_BOT_SETUP);
  const { kind, memberIds } = z
    .object({
      kind: z.enum(dmKindList),
      memberIds: z.array(z.string().min(1)).max(DM_PAYLOAD_MAX).optional(),
    })
    .strict()
    .parse(await req.json());
  const [members, emissions, availability, timeWindows, tasks, publications] =
    await Promise.all([
      db.member.findMany(),
      db.emission.findMany(),
      db.availability.findMany(),
      db.timeWindow.findMany(),
      db.task.findMany(),
      db.publication.findMany(),
    ]);
  let targets = allTargets(
    { members, emissions, availability, timeWindows, tasks, publications },
    { today: parisToday(), appUrl: appUrl() },
  ).filter((t) => t.kind === kind);
  if (memberIds) {
    const wanted = new Set(memberIds);
    targets = targets.filter((t) => wanted.has(t.memberId));
  }
  if (!targets.length) fail("Aucun destinataire pour ce rappel.");
  if (targets.length > DM_PAYLOAD_MAX)
    fail(
      `Trop de destinataires (${targets.length}). Limite : ${DM_PAYLOAD_MAX}. Relancez par groupes.`,
    );
  const byId = new Map(members.map((member) => [member.id, member]));
  return deliverDmBatch(
    targets.map((target) => {
      const member = byId.get(target.memberId);
      return {
        memberId: target.memberId,
        name: member?.name ?? "Membre",
        discordId: member?.discordId ?? null,
        content: target.content,
      };
    }),
    async (discordId, content) => {
      await sendDm(discordId, content);
    },
    {
      onResult: async (result) => {
        await db.dmLog.create({
          data: {
            memberId: result.memberId,
            kind,
            status: result.status,
            detail: result.detail,
          },
        });
      },
    },
  );
});
