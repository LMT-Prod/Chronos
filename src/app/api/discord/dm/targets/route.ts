import { db } from "@/lib/db";
import { endpoint, actor } from "@/lib/server";
import {
  allTargets,
  appUrl,
  parisToday,
  dmKinds,
  latestSentAt,
} from "@/lib/dm-targets";
import { botConfigured } from "@/lib/discord";

// Cibles des messages prives : recalculees a chaque appel, jamais fournies
// par le client. lastSentAt provient du journal des envois reussis.
export const GET = endpoint(async (req) => {
  await actor(req, true);
  const [members, emissions, availability, timeWindows, tasks, publications, logs] =
    await Promise.all([
      db.member.findMany({ orderBy: { createdAt: "asc" } }),
      db.emission.findMany(),
      db.availability.findMany(),
      db.timeWindow.findMany(),
      db.task.findMany(),
      db.publication.findMany(),
      db.dmLog.findMany({ where: { status: "SENT" }, orderBy: { createdAt: "desc" } }),
    ]);
  const targets = allTargets(
    { members, emissions, availability, timeWindows, tasks, publications },
    { today: parisToday(), appUrl: appUrl() },
  );
  const last = latestSentAt(logs);
  return {
    configured: botConfigured(),
    kinds: dmKinds,
    targets: targets.map((t) => {
      const m = members.find((x) => x.id === t.memberId)!;
      return {
        memberId: m.id,
        name: m.name,
        color: m.color,
        hasDiscordId: !!m.discordId,
        kind: t.kind,
        label: t.label,
        count: t.count,
        lastSentAt: last.get(m.id + "|" + t.kind)?.toISOString() ?? null,
      };
    }),
  };
});
