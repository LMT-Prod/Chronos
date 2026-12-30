import { test } from "node:test";
import assert from "node:assert/strict";
import {
  commonSlots,
  threshold,
  sortedTasks,
  reminder,
  dayKey,
} from "../src/lib/dashboard-utils";
import type { Member, Task, Availability } from "../src/lib/types";
const members = Array.from(
  { length: 5 },
  (_, i) =>
    ({
      id: String(i),
      name: "Membre " + i,
      active: true,
      discordId: i === 0 ? "123456" : null,
    }) as Member,
);
test("Le seuil arrondit à la majorité et garde un minimum de deux", () => {
  assert.equal(threshold(1), 2);
  assert.equal(threshold(5), 3);
  assert.equal(threshold(6), 3);
});
test("Les créneaux communs ignorent les membres inactifs et les peut-être", () => {
  const availability = members.map(
    (m, i) =>
      ({
        id: String(i),
        memberId: m.id,
        date: dayKey(),
        slot: "SOIR",
        status: i < 3 ? "YES" : "MAYBE",
      }) as Availability,
  );
  assert.equal(commonSlots(members, availability).length, 1);
  assert.equal(
    commonSlots(
      members.map((m, i) => ({ ...m, active: i !== 0 })),
      availability,
    ).length,
    1,
  );
  availability[1].status = "MAYBE";
  assert.equal(commonSlots(members, availability).length, 0);
});
test("Les tâches terminées restent après les tâches ouvertes, triées par échéance", () => {
  const tasks = [
    { id: "1", status: "DONE", dueDate: "2020-01-01" },
    { id: "2", status: "TODO", dueDate: null },
    { id: "3", status: "DOING", dueDate: "2020-01-02" },
  ] as Task[];
  assert.deepEqual(
    sortedTasks(tasks).map((t) => t.id),
    ["3", "2", "1"],
  );
});
test("Les rappels regroupent les mentions et écartent les tâches terminées", () => {
  const tasks = [
    { title: "À préparer", assigneeId: "0", status: "TODO", dueDate: null },
    { title: "Déjà fait", assigneeId: "0", status: "DONE", dueDate: null },
    { title: "À répartir", assigneeId: null, status: "TODO", dueDate: null },
  ] as Task[];
  const content = reminder(tasks, members);
  assert.match(content, /<@123456>/);
  assert.match(content, /Non assignées/);
  assert.ok(!content.includes("Déjà fait"));
});
