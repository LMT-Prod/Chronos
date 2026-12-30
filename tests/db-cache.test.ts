import { test } from "node:test";
import assert from "node:assert/strict";
test("Un ancien client Prisma sans modèle User ne doit pas survivre au rechargement du serveur", async () => {
  const cache = globalThis as unknown as {
    prisma?: unknown;
    studioDb?: unknown;
  };
  const previous = cache.prisma;
  cache.prisma = {};
  try {
    const { db } = await import("../src/lib/db");
    assert.equal(typeof db.user.findUnique, "function");
    assert.equal(typeof db.session.create, "function");
    assert.equal(typeof db.timeWindow.create, "function");
    assert.notEqual(db, cache.prisma);
    await db.$disconnect();
  } finally {
    cache.prisma = previous;
    delete cache.studioDb;
  }
});
