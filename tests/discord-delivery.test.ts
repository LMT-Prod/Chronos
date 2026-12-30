import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  DISCORD_MESSAGE_LIMIT,
  limitMessage,
  WEBHOOK_MAX_LENGTH,
} from "../src/lib/discord-limits";
import { discordRetryPlan } from "../src/lib/discord-rate";
import { webhookMessageSchema } from "../src/lib/webhook-message";
import {
  DM_ATTEMPT_CAP,
  DM_BUDGET_DETAIL,
  DM_RATE_LIMIT_DETAIL,
  DM_ROUTE_MAX_DURATION,
  DM_TIME_BUDGET_MS,
  deliverDmBatch,
  dmCapDetail,
  type DmQueueItem,
} from "../src/lib/dm-batch";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function person(id: string, discordId: string | null = "snowflake"): DmQueueItem {
  return { memberId: id, name: id, discordId, content: "bonjour " + id };
}

test("le message de salon reste sous la limite Discord de 2000 caractères", () => {
  assert.ok(WEBHOOK_MAX_LENGTH < DISCORD_MESSAGE_LIMIT);
  assert.equal(WEBHOOK_MAX_LENGTH, 1900);
  const trimmed = webhookMessageSchema.parse({ content: "  bonjour  " });
  assert.equal(trimmed.content, "bonjour");
  assert.equal(webhookMessageSchema.safeParse({ content: "   " }).success, false);
  assert.equal(
    webhookMessageSchema.safeParse({ content: "a".repeat(WEBHOOK_MAX_LENGTH) })
      .success,
    true,
  );
  assert.equal(
    webhookMessageSchema.safeParse({
      content: "a".repeat(WEBHOOK_MAX_LENGTH + 1),
    }).success,
    false,
  );
  assert.equal(
    webhookMessageSchema.safeParse({ content: "a".repeat(DISCORD_MESSAGE_LIMIT) })
      .success,
    false,
  );
  assert.equal(
    webhookMessageSchema.safeParse({ content: "bonjour", extra: true }).success,
    false,
  );
});

test("un message trop long est refusé, pas raccourci", () => {
  const exact = "a".repeat(WEBHOOK_MAX_LENGTH);
  assert.equal(limitMessage(exact, WEBHOOK_MAX_LENGTH), exact);
  assert.throws(
    () => limitMessage(exact + "b", WEBHOOK_MAX_LENGTH),
    /Message refusé/,
  );
  assert.throws(
    () => limitMessage("a".repeat(DISCORD_MESSAGE_LIMIT + 1), DISCORD_MESSAGE_LIMIT),
    /limite 2000/,
  );
});

test("un 429 court est réessayé, un plafond global ou long est un échec", () => {
  assert.deepEqual(
    discordRetryPlan({
      status: 200,
      body: "",
      retryAfterHeader: null,
      alreadyRetried: false,
    }),
    { action: "none" },
  );
  assert.deepEqual(
    discordRetryPlan({
      status: 429,
      body: JSON.stringify({ retry_after: 0.5, global: false }),
      retryAfterHeader: "1",
      alreadyRetried: false,
    }),
    { action: "retry", waitMs: 500 },
  );
  const longWait = discordRetryPlan({
    status: 429,
    body: JSON.stringify({ retry_after: 5, global: false }),
    retryAfterHeader: null,
    alreadyRetried: false,
  });
  assert.equal(longWait.action, "fail");
  const globalLimit = discordRetryPlan({
    status: 429,
    body: JSON.stringify({ retry_after: 0.2, global: true }),
    retryAfterHeader: null,
    alreadyRetried: false,
  });
  assert.equal(globalLimit.action, "fail");
  if (globalLimit.action === "fail") assert.equal(globalLimit.global, true);
  const second = discordRetryPlan({
    status: 429,
    body: JSON.stringify({ retry_after: 0.1, global: false }),
    retryAfterHeader: null,
    alreadyRetried: true,
  });
  assert.equal(second.action, "fail");
  assert.deepEqual(
    discordRetryPlan({
      status: 429,
      body: "pas du json",
      retryAfterHeader: "1",
      alreadyRetried: false,
    }),
    { action: "retry", waitMs: 1000 },
  );
});

test("les DM partent par lots parallèles, avec une pause entre les lots", async () => {
  let active = 0;
  let max = 0;
  const sleeps: number[] = [];
  const items = ["a", "b", "c", "d", "e"].map((id) => person(id));
  const report = await deliverDmBatch(
    items,
    async () => {
      active++;
      max = Math.max(max, active);
      await Promise.resolve();
      active--;
    },
    {
      batchSize: 2,
      pauseMs: 1000,
      cap: 20,
      budgetMs: 30_000,
      now: () => 0,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  );
  assert.equal(max, 2);
  assert.deepEqual(sleeps, [1000, 1000]);
  assert.equal(report.sent, 5);
  assert.equal(report.incomplete, false);
  assert.deepEqual(
    report.results.map((result) => result.status),
    ["SENT", "SENT", "SENT", "SENT", "SENT"],
  );
});

test("le plafond par requête reporte le surplus sans appeler Discord", async () => {
  const sent: string[] = [];
  const report = await deliverDmBatch(
    ["a", "b", "c", "d"].map((id) => person(id)),
    async (discordId) => {
      sent.push(discordId);
    },
    {
      cap: 2,
      batchSize: 2,
      pauseMs: 1000,
      budgetMs: 30_000,
      now: () => 0,
      sleep: async () => {
        throw new Error("pas de pause attendue");
      },
    },
  );
  assert.deepEqual(sent, ["snowflake", "snowflake"]);
  assert.equal(report.sent, 2);
  assert.equal(report.notSent, 2);
  assert.equal(report.incompleteReason, "cap");
  assert.deepEqual(report.retryMemberIds, ["c", "d"]);
  assert.equal(report.results[2].detail, dmCapDetail(2));
});

test("sans ID Discord, le destinataire est ignoré et ne consomme pas le plafond", async () => {
  const report = await deliverDmBatch(
    [person("a", null), person("b", "111"), person("c", "222")],
    async () => {},
    { cap: 1, batchSize: 2, now: () => 0, sleep: async () => {} },
  );
  assert.deepEqual(
    report.results.map((result) => result.status),
    ["SKIPPED", "SENT", "NOT_SENT"],
  );
  assert.equal(report.incompleteReason, "cap");
  assert.deepEqual(report.retryMemberIds, ["c"]);
});

test("le budget interrompt avant le lot suivant et laisse un résultat partiel", async () => {
  let t = 0;
  const report = await deliverDmBatch(
    ["a", "b", "c", "d"].map((id) => person(id)),
    async () => {
      t += 20_000;
    },
    {
      batchSize: 2,
      pauseMs: 1000,
      cap: 20,
      budgetMs: 30_000,
      now: () => t,
      sleep: async (ms) => {
        t += ms;
      },
    },
  );
  assert.deepEqual(
    report.results.map((result) => result.status),
    ["SENT", "SENT", "NOT_SENT", "NOT_SENT"],
  );
  assert.equal(report.incompleteReason, "budget");
  assert.equal(report.results[2].detail, DM_BUDGET_DETAIL);
  assert.deepEqual(report.retryMemberIds, ["c", "d"]);
});

test("un rate limit arrête les lots suivants sans les compter comme des échecs", async () => {
  const sleeps: number[] = [];
  const report = await deliverDmBatch(
    ["a", "b", "c", "d"].map((id) => person(id, id)),
    async (discordId) => {
      if (discordId === "a") {
        const error = new Error("Discord limite le débit.");
        (error as Error & { code: string }).code = "RATE_LIMIT";
        throw error;
      }
    },
    {
      batchSize: 2,
      pauseMs: 1000,
      cap: 20,
      budgetMs: 30_000,
      now: () => 0,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  );
  assert.deepEqual(sleeps, []);
  assert.equal(report.results[0].status, "FAILED");
  assert.equal(report.results[1].status, "SENT");
  assert.equal(report.results[2].status, "NOT_SENT");
  assert.equal(report.results[2].detail, DM_RATE_LIMIT_DETAIL);
  assert.equal(report.incompleteReason, "rate_limit");
  assert.deepEqual(report.retryMemberIds, ["c", "d"]);
});

test("une erreur isolée n’interrompt pas le reste du lot", async () => {
  const report = await deliverDmBatch(
    ["a", "b", "c"].map((id) => person(id, id)),
    async (discordId) => {
      if (discordId === "b") throw new Error("DM fermés");
    },
    { batchSize: 2, pauseMs: 0, now: () => 0, sleep: async () => {} },
  );
  assert.deepEqual(
    report.results.map((result) => result.status),
    ["SENT", "FAILED", "SENT"],
  );
  assert.equal(report.incomplete, false);
  assert.equal(report.results[1].detail, "DM fermés");
});

test("le budget d’envoi reste sous maxDuration, déclaré sur les routes DM", () => {
  assert.ok(DM_TIME_BUDGET_MS < DM_ROUTE_MAX_DURATION * 1000);
  assert.ok(DM_ATTEMPT_CAP < 50);
  for (const rel of [
    "src/app/api/discord/dm/route.ts",
    "src/app/api/discord/dm/custom/route.ts",
  ]) {
    const source = readFileSync(join(root, rel), "utf8");
    assert.match(
      source,
      new RegExp(`export const maxDuration = ${DM_ROUTE_MAX_DURATION}\\b`),
    );
  }
});
