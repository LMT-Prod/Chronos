import { PrismaClient } from "@prisma/client";
import { randomBytes, createHash } from "node:crypto";
import { writeFileSync, readFileSync } from "node:fs";
const db = new PrismaClient();
const path = "/tmp/le-studio-auth-qa.json";
try {
  if (process.argv[2] === "reset-windows") {
    const f = JSON.parse(readFileSync(path, "utf8"));
    await db.timeWindow.deleteMany({
      where: { memberId: { in: f.memberIds } },
    });
    console.log("Créneaux QA réinitialisés.");
  } else if (process.argv[2] === "cleanup") {
    const f = JSON.parse(readFileSync(path, "utf8"));
    const associated = await db.user.findMany({
      where: { id: { in: f.userIds } },
      select: { memberId: true },
    });
    f.memberIds = [
      ...new Set([
        ...f.memberIds,
        ...associated.map((u) => u.memberId).filter(Boolean),
      ]),
    ];
    await db.emission.deleteMany({
      where: { id: { in: f.emissionIds || [] } },
    });
    await db.task.deleteMany({ where: { assigneeId: { in: f.memberIds } } });
    await db.user.deleteMany({ where: { id: { in: f.userIds } } });
    await db.member.deleteMany({ where: { id: { in: f.memberIds } } });
    console.log("Fixtures de test retirées.");
  } else {
    const suffix = Date.now().toString();
    const memberIds = [],
      userIds = [],
      identities = {};
    for (const [i, kind] of [
      "admin",
      "member",
      "pending",
      "waiting",
    ].entries()) {
      const member = ["pending", "waiting"].includes(kind)
        ? null
        : await db.member.create({
            data: {
              name: "QA " + kind + " " + suffix,
              role: kind === "admin" ? "ADMIN" : "MEMBER",
            },
          });
      if (member) memberIds.push(member.id);
      const user = await db.user.create({
        data: {
          discordId: "99" + suffix + i,
          name: "QA " + kind + " " + suffix,
          status: ["pending", "waiting"].includes(kind)
            ? "PENDING"
            : "APPROVED",
          memberId: member?.id,
        },
      });
      userIds.push(user.id);
      const token = randomBytes(32).toString("base64url");
      await db.session.create({
        data: {
          userId: user.id,
          tokenHash: createHash("sha256").update(token).digest("hex"),
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      identities[kind] = {
        userId: user.id,
        memberId: member?.id,
        token,
        name: user.name,
        discordId: user.discordId,
      };
    }
    const episode = await db.emission.create({
      data: {
        title: "Émission QA " + suffix,
        status: "PREP",
        date: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
        time: "19:30",
      },
    });
    writeFileSync(
      path,
      JSON.stringify({
        memberIds,
        userIds,
        identities,
        emissionIds: [episode.id],
      }),
      { mode: 0o600 },
    );
    console.log(
      "Fixtures temporaires créées ; sessions de test conservées uniquement dans /tmp.",
    );
  }
} catch (e) {
  console.error("Préparation QA impossible :", e.code || e.name);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
