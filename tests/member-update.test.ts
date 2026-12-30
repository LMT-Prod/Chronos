import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adminMemberPatch,
  discordIdChangeAllowed,
  memberUpdateDecision,
  selfMemberPatch,
} from "../src/lib/member-update";

const self = {
  actorId: "me",
  actorRole: "MEMBER",
  targetId: "me",
};

test("Un membre modifie son nom, sa couleur et son ID Discord", () => {
  const decision = memberUpdateDecision({
    ...self,
    body: { name: "Moi", color: "#f43f5e", discordId: "12345" },
  });
  assert.equal(decision.ok, true);
  if (decision.ok) assert.equal(decision.admin, false);
  assert.deepEqual(
    selfMemberPatch.parse({ name: "Moi", color: "#F43F5E", discordId: null }),
    { name: "Moi", color: "#F43F5E", discordId: null },
  );
});

test("Un membre qui force un rôle, le sien ou non, reçoit 403", () => {
  for (const body of [
    { role: "ADMIN" },
    { role: "MEMBER" },
    { name: "Moi", role: "ADMIN" },
    { active: false },
    { name: "Moi", active: true },
    { color: "#f43f5e", userId: "autre" },
  ]) {
    const decision = memberUpdateDecision({ ...self, body });
    assert.equal(decision.ok, false);
    if (!decision.ok) assert.equal(decision.status, 403);
  }
});

test("Un membre ne modifie pas la fiche d’un autre", () => {
  const decision = memberUpdateDecision({
    actorId: "me",
    actorRole: "MEMBER",
    targetId: "autre",
    body: { name: "Intrusion" },
  });
  assert.deepEqual(decision, {
    ok: false,
    status: 403,
    message: "Vous ne pouvez modifier que votre fiche.",
  });
});

test("Un admin modifie le rôle et l’activité, pas un champ hors liste", () => {
  const allowed = memberUpdateDecision({
    actorId: "admin",
    actorRole: "ADMIN",
    targetId: "autre",
    body: { role: "MEMBER", active: false, name: "Lou" },
  });
  assert.equal(allowed.ok, true);
  if (allowed.ok) assert.equal(allowed.admin, true);
  const forbidden = memberUpdateDecision({
    actorId: "admin",
    actorRole: "ADMIN",
    targetId: "autre",
    body: { name: "Lou", approvedBy: "quelqu’un" },
  });
  assert.equal(forbidden.ok, false);
  if (!forbidden.ok) assert.equal(forbidden.status, 403);
  assert.equal(
    adminMemberPatch.safeParse({ role: "ADMIN", active: true }).success,
    true,
  );
  assert.equal(adminMemberPatch.safeParse({ role: "OWNER" }).success, false);
});

test("Un corps qui n’est pas un objet est invalide, sans être un refus de droit", () => {
  for (const body of [null, [], "nom", 3]) {
    const decision = memberUpdateDecision({ ...self, body });
    assert.equal(decision.ok, false);
    if (!decision.ok) assert.equal(decision.status, 400);
  }
});

test("L’identifiant Discord lié ne se remplace pas par un autre compte", () => {
  const linked = {
    hasLinkedUser: true,
    linkedDiscordId: "11111",
    currentDiscordId: "11111",
  };
  assert.equal(
    discordIdChangeAllowed({ ...linked, nextDiscordId: "22222" }),
    false,
  );
  assert.equal(
    discordIdChangeAllowed({ ...linked, nextDiscordId: "11111" }),
    true,
  );
  assert.equal(
    discordIdChangeAllowed({ ...linked, nextDiscordId: undefined }),
    true,
  );
  assert.equal(
    discordIdChangeAllowed({
      hasLinkedUser: true,
      linkedDiscordId: "11111",
      currentDiscordId: null,
      nextDiscordId: "11111",
    }),
    true,
  );
  assert.equal(
    discordIdChangeAllowed({
      hasLinkedUser: false,
      linkedDiscordId: null,
      currentDiscordId: null,
      nextDiscordId: "33333",
    }),
    true,
  );
  assert.equal(
    discordIdChangeAllowed({
      ...linked,
      nextDiscordId: null,
    }),
    false,
  );
});
