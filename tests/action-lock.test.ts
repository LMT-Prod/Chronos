import { test } from "node:test";
import assert from "node:assert/strict";
import { createActionLock, resourceOf, runMutation } from "../src/lib/action-lock";

test("la ressource se lit sur le premier segment du chemin", () => {
  assert.equal(resourceOf("tasks/abc"), "tasks");
  assert.equal(resourceOf("publications/abc/comments"), "publications");
  assert.equal(resourceOf("publications/comments/abc"), "publications");
  assert.equal(resourceOf("time-windows/batch"), "time-windows");
  assert.equal(resourceOf("sequences/reorder"), "sequences");
});

test("la même ressource ne part pas deux fois, une autre si", () => {
  const lock = createActionLock();
  assert.equal(lock.tryAcquire("tasks/a"), true);
  assert.equal(lock.tryAcquire("tasks/a"), false);
  assert.equal(lock.tryAcquire("tasks/b"), false);
  assert.equal(lock.tryAcquire("publications/c"), true);
  assert.equal(lock.isBusy("tasks"), true);
  assert.equal(lock.isBusy("publications"), true);
  assert.equal(lock.isBusy("docs"), false);
  lock.release("tasks/a");
  assert.equal(lock.isBusy("tasks"), false);
  assert.equal(lock.tryAcquire("tasks/b"), true);
});

test("un double appel n’envoie pas la seconde requête", async () => {
  const lock = createActionLock();
  let calls = 0;
  let finish: (value: { id: string }) => void = () => {};
  const send = () => {
    calls += 1;
    return new Promise<{ id: string }>((resolve) => {
      finish = resolve;
    });
  };
  const first = runMutation({ path: "tasks/a", lock, send });
  const second = await runMutation({ path: "tasks/b", lock, send });
  const other = runMutation({
    path: "docs/d",
    lock,
    send: async () => {
      calls += 1;
      return { id: "d" };
    },
  });
  assert.equal(second.ok, false);
  if (!second.ok) assert.equal(second.duplicate, true);
  const otherResult = await other;
  assert.equal(otherResult.ok, true);
  assert.equal(calls, 2);
  finish({ id: "a" });
  const firstResult = await first;
  assert.equal(firstResult.ok, true);
  if (firstResult.ok) assert.deepEqual(firstResult.body, { id: "a" });
  assert.equal(lock.isBusy("tasks"), false);
});
