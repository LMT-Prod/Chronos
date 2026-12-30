import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError, api, isAuthFailure } from "../src/lib/client";
const unavailable = () =>
  Response.json(
    {
      error: "Base temporairement indisponible",
      code: "DATABASE_UNAVAILABLE",
      retryable: true,
    },
    { status: 503 },
  );
test("Une lecture reprend une seule fois après une panne temporaire", async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () =>
    ++calls === 1 ? unavailable() : Response.json({ ok: true });
  try {
    assert.deepEqual(await api("bootstrap"), { ok: true });
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = previous;
  }
});
test("Une écriture en échec ne doit jamais être rejouée automatiquement", async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return unavailable();
  };
  try {
    await assert.rejects(
      api("tasks", "POST", { title: "Test" }),
      /indisponible/,
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = previous;
  }
});
test("Une coupure réseau devient un message français", async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError("Failed to fetch");
  };
  try {
    await assert.rejects(api("bootstrap"), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 0);
      assert.equal(isAuthFailure(error), false);
      assert.match(error.message, /Connexion impossible/);
      assert.equal(error.message.includes("Failed to fetch"), false);
      return true;
    });
  } finally {
    globalThis.fetch = previous;
  }
});
test("Seuls 401 et 403 sont des échecs d’authentification", async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () =>
    Response.json({ error: "Connectez-vous avec Discord." }, { status: 401 });
  try {
    await assert.rejects(api("bootstrap"), (error: unknown) => {
      assert.equal(isAuthFailure(error), true);
      assert.match((error as Error).message, /Discord/);
      return true;
    });
  } finally {
    globalThis.fetch = previous;
  }
  globalThis.fetch = async () =>
    Response.json(
      { error: "Votre accès doit être validé par un admin." },
      { status: 403 },
    );
  try {
    await assert.rejects(api("bootstrap"), (error: unknown) => {
      assert.equal(isAuthFailure(error), true);
      return true;
    });
  } finally {
    globalThis.fetch = previous;
  }
  globalThis.fetch = async () =>
    Response.json({ error: "Erreur interne du serveur." }, { status: 500 });
  try {
    await assert.rejects(api("bootstrap"), (error: unknown) => {
      assert.equal(isAuthFailure(error), false);
      assert.match((error as Error).message, /Erreur interne/);
      return true;
    });
  } finally {
    globalThis.fetch = previous;
  }
});
test("Une réponse serveur non JSON affiche un message lisible", async () => {
  const previous = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response("<html>error</html>", { status: 502 });
  try {
    await assert.rejects(
      api("bootstrap"),
      /serveur est temporairement indisponible/,
    );
  } finally {
    globalThis.fetch = previous;
  }
});
