import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../src/lib/client";
import {
  applyLoadError,
  interpretSession,
  loadDashboard,
  type SessionResponse,
} from "../src/lib/session-load";
import type { State } from "../src/lib/types";

const state = { currentMemberId: "m1" } as State;

function session(partial: Partial<SessionResponse>): SessionResponse {
  return {
    configured: true,
    needsAdminSetup: false,
    user: null,
    state: null,
    ...partial,
  };
}

test("le démarrage n’appelle que session", async () => {
  const paths: string[] = [];
  const result = await loadDashboard(async (path) => {
    paths.push(path);
    return session({
      user: {
        id: "u",
        name: "Léo",
        avatar: null,
        status: "APPROVED",
        discordId: "1",
        memberId: "m1",
        role: "ADMIN",
        active: true,
      },
      state,
    });
  });
  assert.deepEqual(paths, ["session"]);
  assert.equal(result.state, state);
  assert.equal(result.auth.user?.name, "Léo");
  assert.equal("state" in result.auth, false);
});

test("un compte non ouvert n’emporte pas les données", () => {
  const pending = interpretSession(
    session({
      user: {
        id: "u",
        name: "En attente",
        avatar: null,
        status: "PENDING",
        discordId: "1",
        memberId: null,
      },
      state,
    }),
  );
  assert.equal(pending.state, null);
  const anonymous = interpretSession(session({ state }));
  assert.equal(anonymous.state, null);
});

test("une erreur réseau pendant le rafraîchissement garde l’écran", () => {
  const failure = applyLoadError(
    state,
    new ApiError("Connexion impossible. Vérifiez votre réseau.", 0),
  );
  assert.equal(failure.state, state);
  assert.equal(failure.authFailed, false);
  assert.match(failure.error, /Connexion impossible/);
});

test("un 401 ou un 403 renvoie vers l’écran de connexion", () => {
  for (const status of [401, 403]) {
    const failure = applyLoadError(
      state,
      new ApiError("Connectez-vous avec Discord.", status),
    );
    assert.equal(failure.state, null);
    assert.equal(failure.authFailed, true);
  }
});
