import { db } from "@/lib/db";
import { endpoint, actor } from "@/lib/server";
export const GET = endpoint(async (req) => {
  await actor(req, true);
  const [requests, events, sessions] = await Promise.all([
    db.user.findMany({
      where: { status: "PENDING" },
      select: {
        id: true,
        name: true,
        discordId: true,
        avatar: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    }),
    db.loginEvent.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, discordId: true } } },
    }),
    db.session.findMany({
      where: {
        expiresAt: { gt: new Date() },
        user: { status: "APPROVED", member: { active: true } },
      },
      select: {
        userId: true,
        lastSeenAt: true,
        user: { select: { name: true, memberId: true } },
      },
      orderBy: { lastSeenAt: "desc" },
    }),
  ]);
  return { requests, events, sessions };
});
