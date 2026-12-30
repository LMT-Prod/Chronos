import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applySequenceOrder,
  cumulativeStarts,
  dropSequenceOverride,
  formatRunClock,
  reorderSequenceIds,
  serverSequenceIds,
} from "../src/lib/sequence-order";

const sequences = [
  { id: "a", order: 0, title: "Cold open", duration: 4 },
  { id: "b", order: 1, title: "Sujet", duration: 26 },
  { id: "c", order: 2, title: "Outro", duration: 240 },
];

test("Le dépôt place la séquence à l’endroit visé", () => {
  assert.deepEqual(reorderSequenceIds(["a", "b", "c"], "c", "a"), [
    "c",
    "a",
    "b",
  ]);
  assert.equal(reorderSequenceIds(["a", "b"], "a", "a"), null);
  assert.equal(reorderSequenceIds(["a"], "a", "z"), null);
});

test("L’ordre affiché suit le dépôt, puis le serveur quand il a rattrapé", () => {
  const moved = reorderSequenceIds(["a", "b", "c"], "c", "a");
  assert.ok(moved);
  assert.deepEqual(
    applySequenceOrder(sequences, moved).map((item) => item.id),
    ["c", "a", "b"],
  );
  assert.equal(dropSequenceOverride(["a", "b", "c"], moved, false)?.join(), moved.join());
  assert.equal(dropSequenceOverride(moved, moved, false), null);
  assert.deepEqual(
    applySequenceOrder(sequences, null).map((item) => item.order),
    [0, 1, 2],
  );
});

test("Un échec restaure l’ordre précédent", () => {
  const previous = serverSequenceIds(sequences);
  const moved = reorderSequenceIds(previous, "b", "c");
  assert.deepEqual(moved, ["a", "c", "b"]);
  assert.equal(dropSequenceOverride(previous, moved, true), null);
  assert.deepEqual(
    applySequenceOrder(sequences, dropSequenceOverride(previous, moved, true)).map(
      (item) => item.id,
    ),
    previous,
  );
  assert.deepEqual(
    applySequenceOrder(sequences, ["a", "b", "inconnu"]).map((item) => item.id),
    previous,
  );
});

test("L’heure de début cumulée part de 00:00 et atteint 04:30", () => {
  assert.equal(formatRunClock(0), "00:00");
  assert.equal(formatRunClock(4), "00:04");
  assert.equal(formatRunClock(270), "04:30");
  assert.deepEqual(cumulativeStarts([4, 26, 240]), ["00:00", "00:04", "00:30"]);
  assert.deepEqual(cumulativeStarts([150, 120]), ["00:00", "02:30"]);
  assert.deepEqual(cumulativeStarts([4, null, 2]), ["00:00", "00:04", "00:04"]);
  assert.equal(cumulativeStarts([270])[0], "00:00");
  assert.equal(formatRunClock(cumulativeStarts([270]).length ? 270 : 0), "04:30");
});
