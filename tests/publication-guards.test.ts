import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parisMonthDays,
  parisToday,
  syncReminderDraft,
} from "../src/lib/dashboard-utils";
import { httpUrl } from "../src/lib/http-url";

test("aujourd’hui des publications est le jour de Paris", () => {
  const instant = new Date("2026-12-15T23:30:00.000Z");
  assert.equal(parisToday(instant), "2026-12-16");
  assert.notEqual(instant.toISOString().slice(0, 10), parisToday(instant));
});

test("la grille du mois commence un lundi, sans dépendre du fuseau local", () => {
  const days = parisMonthDays(2026, 12);
  assert.equal(days.length, 42);
  assert.equal(days[0], "2026-11-30");
  assert.equal(days[1], "2026-12-01");
  assert.ok(days.includes("2026-12-31"));
});

test("un aperçu modifié n’est pas écrasé, un aperçu intact suit les tâches", () => {
  assert.deepEqual(syncReminderDraft("à la main", "généré", "nouveau"), {
    content: "à la main",
    lastGenerated: "généré",
    replaced: false,
  });
  assert.deepEqual(syncReminderDraft("généré", "généré", "nouveau"), {
    content: "nouveau",
    lastGenerated: "nouveau",
    replaced: true,
  });
});

test("seuls les liens http(s) sont rendus", () => {
  assert.equal(httpUrl("https://example.com/a.png"), "https://example.com/a.png");
  assert.equal(httpUrl("http://example.com/a"), "http://example.com/a");
  assert.equal(httpUrl("javascript:alert(1)"), null);
  assert.equal(httpUrl("data:text/html,hi"), null);
  assert.equal(httpUrl("notaurl"), null);
});
