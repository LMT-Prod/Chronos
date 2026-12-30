import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const base = process.env.STUDIO_TEST_URL;
if (!base)
  throw new Error("Définir STUDIO_TEST_URL. Préparer les fixtures QA dédiées.");
const fixturePath = "/tmp/le-studio-auth-qa.json";
const fixtures = JSON.parse(readFileSync(fixturePath, "utf8"));
const { admin, member, pending } = fixtures.identities;
async function request(
  path,
  method = "GET",
  data,
  identity,
  origin = base,
  extra = {},
) {
  const res = await fetch(base + "/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      ...(identity ? { Cookie: "studio-session=" + identity.token } : {}),
      ...extra,
    },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  return { status: res.status, data: await res.json() };
}
assert.equal((await request("bootstrap")).status, 401);
assert.equal(
  (
    await request("bootstrap", "GET", undefined, undefined, base, {
      "x-member-id": admin.memberId,
    })
  ).status,
  401,
);
assert.equal(
  (await request("bootstrap", "GET", undefined, pending)).status,
  403,
);
const state = (await request("bootstrap", "GET", undefined, admin)).data;
assert.equal(state.currentMemberId, admin.memberId);
assert.equal((await request("settings", "GET", undefined, member)).status, 403);
assert.ok(
  !(
    "discord_webhook_url" in
    (await request("bootstrap", "GET", undefined, member)).data.settings
  ),
);
const sessionAnon = await request("session");
assert.equal(sessionAnon.status, 200);
assert.equal(sessionAnon.data.user, null);
assert.equal(sessionAnon.data.state, null);
const sessionPending = await request("session", "GET", undefined, pending);
assert.equal(sessionPending.status, 200);
assert.equal(sessionPending.data.user.status, "PENDING");
assert.equal(sessionPending.data.state, null);
const sessionMember = await request("session", "GET", undefined, member);
assert.equal(sessionMember.status, 200);
assert.equal(sessionMember.data.state.currentMemberId, member.memberId);
assert.ok(!("discord_webhook_url" in sessionMember.data.state.settings));
const sessionAdmin = await request("session", "GET", undefined, admin);
assert.equal(sessionAdmin.status, 200);
assert.equal(sessionAdmin.data.state.currentMemberId, admin.memberId);
assert.equal((await request("access", "GET", undefined, member)).status, 403);
assert.equal(
  (
    await request(
      "tasks",
      "POST",
      { title: "CSRF" },
      admin,
      "https://evil.example",
    )
  ).status,
  403,
);
assert.equal(
  (
    await request(
      "emissions/" + fixtures.emissionIds[0],
      "PATCH",
      { fcValidated: true },
      member,
    )
  ).status,
  403,
);
assert.equal(
  (
    await request(
      "emissions/" + fixtures.emissionIds[0],
      "DELETE",
      undefined,
      member,
    )
  ).status,
  403,
);
const created = await request(
  "time-windows",
  "POST",
  {
    date: "2099-01-01",
    startMinute: 600,
    endMinute: 660,
    status: "YES",
    memberId: admin.memberId,
  },
  member,
);
assert.equal(created.status, 200);
assert.equal(created.data.memberId, member.memberId);
assert.equal(
  (
    await request(
      "time-windows/" + created.data.id,
      "PATCH",
      { date: "2099-01-01", startMinute: 660, endMinute: 720, status: "YES" },
      admin,
    )
  ).status,
  403,
);
assert.equal(
  (
    await request(
      "time-windows",
      "POST",
      { date: "2099-01-01", startMinute: 630, endMinute: 720, status: "MAYBE" },
      member,
    )
  ).status,
  409,
);
assert.equal(
  (
    await request(
      "time-windows",
      "POST",
      { date: "2099-01-01", startMinute: 601, endMinute: 660, status: "YES" },
      member,
    )
  ).status,
  400,
);
assert.equal(
  (
    await request(
      "time-windows/" + created.data.id,
      "PATCH",
      { date: "2099-01-02", startMinute: 660, endMinute: 720, status: "YES" },
      member,
    )
  ).status,
  200,
);
const cell = (
  await request("bootstrap", "GET", undefined, member)
).data.timeWindows.find((w) => w.id === created.data.id);
assert.equal(cell.date, "2099-01-02");
assert.equal(
  (await request("time-windows/" + cell.id, "DELETE", undefined, member))
    .status,
  200,
);
assert.equal(
  (await request("members", "POST", { name: "Intrus" }, member)).status,
  403,
);
assert.equal(
  (
    await request(
      "members/" + admin.memberId,
      "DELETE",
      undefined,
      member,
    )
  ).status,
  403,
);
assert.equal(
  (
    await request(
      "members/" + member.memberId,
      "PATCH",
      { name: "QA renommé", color: "#38bdf8" },
      member,
    )
  ).status,
  200,
);
for (const body of [
  { role: "ADMIN" },
  { active: false },
  { name: "QA renommé", role: "MEMBER" },
  { name: "QA renommé", approvedBy: "quelqu’un" },
])
  assert.equal(
    (await request("members/" + member.memberId, "PATCH", body, member)).status,
    403,
    "PATCH membre " + JSON.stringify(body),
  );
assert.equal(
  (
    await request(
      "members/" + admin.memberId,
      "PATCH",
      { name: "Intrusion" },
      member,
    )
  ).status,
  403,
);
const untouched = (await request("bootstrap", "GET", undefined, member)).data;
const selfAfterForbidden = untouched.members.find(
  (item) => item.id === member.memberId,
);
assert.equal(selfAfterForbidden.role, "MEMBER");
assert.equal(selfAfterForbidden.name, "QA renommé");
assert.notEqual(
  untouched.members.find((item) => item.id === admin.memberId).name,
  "Intrusion",
);
assert.equal(
  (
    await request(
      "members/" + member.memberId,
      "PATCH",
      { discordId: "12345678901234567" },
      member,
    )
  ).status,
  409,
);
assert.equal(
  (
    await request(
      "members/" + member.memberId,
      "PATCH",
      { discordId: member.discordId },
      member,
    )
  ).status,
  200,
);
assert.equal(
  (
    await request(
      "members/" + member.memberId,
      "PATCH",
      { role: "ADMIN" },
      admin,
    )
  ).status,
  200,
);
assert.equal(
  (
    await request(
      "members/" + member.memberId,
      "PATCH",
      { role: "MEMBER", name: member.name, color: "#f43f5e" },
      admin,
    )
  ).status,
  200,
);
const own = state.members.filter((m) => m.active && m.role === "ADMIN");
if (own.length === 1)
  assert.equal(
    (
      await request(
        "members/" + admin.memberId,
        "PATCH",
        { active: false },
        admin,
      )
    ).status,
    409,
  );
assert.equal(
  (
    await request(
      "access/" + pending.userId,
      "PATCH",
      { decision: "APPROVED" },
      member,
    )
  ).status,
  403,
);
const approved = await request(
  "access/" + pending.userId,
  "PATCH",
  { decision: "APPROVED" },
  admin,
);
assert.equal(approved.status, 200);
const newlyAllowed = await request("bootstrap", "GET", undefined, pending);
assert.equal(newlyAllowed.status, 200);
fixtures.memberIds.push(newlyAllowed.data.currentMemberId);
writeFileSync(fixturePath, JSON.stringify(fixtures), { mode: 0o600 });
assert.equal(
  (
    await request(
      "access/" + pending.userId,
      "PATCH",
      { decision: "APPROVED" },
      admin,
    )
  ).status,
  409,
);
const logs = (await request("access", "GET", undefined, admin)).data;
assert.ok(logs.events.some((e) => e.action.startsWith("APPROVED by ")));
assert.equal(
  (
    await request(
      "docs",
      "POST",
      { title: "URL interdite", url: "javascript:alert(1)" },
      admin,
    )
  ).status,
  400,
);
assert.equal(
  (await request("discord/dm/targets", "GET", undefined, member)).status,
  403,
);
assert.equal(
  (
    await request("discord/dm", "POST", { kind: "AVAILABILITY" }, member)
  ).status,
  403,
);
assert.equal(
  (await request("discord/dm/test", "POST", undefined, member)).status,
  403,
);
assert.equal(
  (
    await request(
      "discord/dm/custom",
      "POST",
      { memberIds: [member.memberId], content: "Test" },
      member,
    )
  ).status,
  403,
);
assert.equal(
  (await request("discord/dm/targets", "GET", undefined, admin)).status,
  200,
);
const createdPub = await request(
  "publications",
  "POST",
  {
    title: "QA Publication",
    network: "INSTAGRAM",
    publishDate: "2026-12-15",
    publishTime: "18:00",
    content: "Texte de test",
    media: [{ kind: "IMAGE", label: "Visuel", url: "https://example.com/a.png" }],
  },
  member,
);
assert.equal(createdPub.status, 200);
assert.equal(createdPub.data.status, "DRAFT");
assert.equal(
  (
    await request(
      "publications/" + createdPub.data.id,
      "PATCH",
      { status: "REVIEW" },
      member,
    )
  ).status,
  200,
);
assert.equal(
  (
    await request(
      "publications/" + createdPub.data.id,
      "PATCH",
      { status: "VALIDATED" },
      member,
    )
  ).status,
  403,
);
const validatedPub = await request(
  "publications/" + createdPub.data.id,
  "PATCH",
  { status: "VALIDATED" },
  admin,
);
assert.equal(validatedPub.status, 200);
assert.equal(validatedPub.data.status, "VALIDATED");
const pubComment = await request(
  `publications/${createdPub.data.id}/comments`,
  "POST",
  { content: "Bon pour diffusion" },
  member,
);
assert.equal(pubComment.status, 200);
const bypass = await request(
  "publications/" + createdPub.data.id,
  "PATCH",
  { status: "PUBLISHED", title: "Texte modifié sans revalidation" },
  member,
);
assert.equal(bypass.status, 403);
const stillValidated = (
  await request("bootstrap", "GET", undefined, admin)
).data.publications.find((item) => item.id === createdPub.data.id);
assert.equal(stillValidated.status, "VALIDATED");
assert.notEqual(stillValidated.title, "Texte modifié sans revalidation");
const foreign = await request(
  "publications",
  "POST",
  { title: "Publication admin", network: "DISCORD", content: "Réservée" },
  admin,
);
assert.equal(foreign.status, 200);
assert.equal(foreign.data.ownerId, admin.memberId);
for (const [method, body] of [
  ["PATCH", { title: "Intrusion" }],
  ["PATCH", { status: "REVIEW" }],
  ["PATCH", { publishDate: "2026-12-20", publishTime: "18:00" }],
  [
    "PATCH",
    { media: [{ kind: "LINK", url: "https://example.com/visuel.png" }] },
  ],
  ["DELETE", undefined],
]) {
  const denied = await request(
    "publications/" + foreign.data.id,
    method,
    body,
    member,
  );
  assert.equal(denied.status, 403, method + " " + JSON.stringify(body));
}
const adminNote = await request(
  `publications/${foreign.data.id}/comments`,
  "POST",
  { content: "Note interne" },
  admin,
);
assert.equal(adminNote.status, 200);
const foreignComment = await request(
  "publications/comments/" + adminNote.data.id,
  "DELETE",
  undefined,
  member,
);
assert.equal(foreignComment.status, 403);
assert.equal(
  (
    await request(
      "publications/comments/" + pubComment.data.id,
      "DELETE",
      undefined,
      member,
    )
  ).status,
  200,
);
assert.equal(
  (await request("publications/" + foreign.data.id, "DELETE", undefined, admin))
    .status,
  200,
);
assert.equal(
  (await request("publications/" + createdPub.data.id, "DELETE", undefined, admin))
    .status,
  200,
);
const channelDenied = await request(
  "discord/send",
  "POST",
  { content: "bonjour" },
  member,
);
assert.equal(channelDenied.status, 403);
assert.equal(JSON.stringify(channelDenied.data).includes("DISCORD_BOT_TOKEN"), false);
assert.equal(JSON.stringify(channelDenied.data).includes("Vercel"), false);
const tooLong = await request(
  "discord/send",
  "POST",
  { content: "a".repeat(1901) },
  admin,
);
assert.equal(tooLong.status, 400);
assert.equal(JSON.stringify(tooLong.data).includes("a".repeat(1900)), false);
const callback = await fetch(
  base + "/api/auth/discord/callback?code=bad&state=bad",
  { redirect: "manual" },
);
assert.equal(callback.status, 307);
assert.ok(callback.headers.get("location").includes("authError=state"));
const loggedOut = await request("auth/logout", "POST", undefined, member);
assert.equal(loggedOut.status, 200);
assert.equal(
  (await request("bootstrap", "GET", undefined, member)).status,
  401,
);
console.log(
  "API : sessions serveur, identité non falsifiable, droits admin, CSRF, validation des accès, journal, planning persistant, chevauchements et déconnexion vérifiés. Aucun envoi Discord.",
);
