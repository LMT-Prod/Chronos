import { PrismaClient, Prisma } from "@prisma/client";
import { randomBytes, createHash } from "node:crypto";
import assert from "node:assert/strict";
const db = new PrismaClient();
const base = process.env.STUDIO_TEST_URL || "http://localhost:3000";
let userId;
try {
  const token = randomBytes(32).toString("base64url");
  const id = "qa-session-" + randomBytes(8).toString("hex");
  const user = await db.$transaction(
    async (tx) => {
      const user = await tx.user.create({
        data: {
          discordId: id,
          name: "QA diagnostic session",
          status: "PENDING",
        },
      });
      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: createHash("sha256").update(token).digest("hex"),
          expiresAt: new Date(Date.now() + 60000),
        },
      });
      await tx.loginEvent.create({
        data: { userId: user.id, action: "PENDING_LOGIN" },
      });
      return user;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  userId = user.id;
  const headers = { Cookie: "studio-session=" + token, Origin: base };
  const me = await fetch(base + "/api/auth/me", { headers });
  assert.equal(me.status, 200);
  const data = await me.json();
  assert.equal(data.user?.id, user.id);
  assert.equal(data.user?.status, "PENDING");
  const denied = await fetch(base + "/api/bootstrap", { headers });
  assert.equal(denied.status, 403);
  const logout = await fetch(base + "/api/auth/logout", {
    method: "POST",
    headers,
  });
  assert.equal(logout.status, 200);
  assert.equal(await db.session.count({ where: { userId } }), 0);
  console.log(
    "Session PostgreSQL créée ; le serveur courant la reconnaît, protège le dashboard et la supprime à la déconnexion.",
  );
} catch (e) {
  console.error("Échec du contrôle de session :", e.code || e.name);
  process.exitCode = 1;
} finally {
  if (userId) await db.user.delete({ where: { id: userId } });
  await db.$disconnect();
}
