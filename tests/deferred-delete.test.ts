import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createUndoDeletes,
  hideFromDashboard,
  type Clock,
  type DeleteFailure,
  type DeleteJob,
} from "../src/lib/deferred-delete";

function harness(send: (path: string) => Promise<void>) {
  let fire: (() => void) | null = null;
  const failures: DeleteFailure[] = [];
  let committed = 0;
  const clock: Clock = {
    set(fn) {
      fire = fn;
      return fn;
    },
    clear() {
      fire = null;
    },
  };
  const queue = createUndoDeletes({
    delayMs: 5000,
    clock,
    now: () => 0,
    send,
    onFailure: (failure) => failures.push(failure),
    onCommitted: () => {
      committed += 1;
      return true;
    },
  });
  return {
    queue,
    failures,
    committed: () => committed,
    expire() {
      const current = fire;
      assert.ok(current, "un minuteur est armé");
      fire = null;
      current();
    },
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const job: DeleteJob = { id: "t1", path: "tasks/t1" };

test("À l’expiration, la suppression part une seule fois", async () => {
  const sent: string[] = [];
  const { queue, expire, committed } = harness(async (path) => {
    sent.push(path);
  });
  queue.arm(job);
  assert.equal(queue.has("t1"), true);
  expire();
  await flush();
  assert.deepEqual(sent, ["tasks/t1"]);
  assert.equal(committed(), 1);
  assert.equal(queue.has("t1"), false);
  assert.equal(queue.undo("t1"), false);
});

test("Annuler restaure l’élément sans appel", async () => {
  const sent: string[] = [];
  const { queue, expire } = harness(async (path) => {
    sent.push(path);
  });
  queue.arm(job);
  assert.equal(queue.undo("t1"), true);
  assert.equal(queue.has("t1"), false);
  assert.throws(() => expire());
  await flush();
  assert.deepEqual(sent, []);
});

test("Une erreur d’envoi restaure l’élément et transmet le message", async () => {
  const { queue, expire, failures, committed } = harness(async () => {
    throw Object.assign(new Error("Le serveur n’a pas répondu."), { status: 500 });
  });
  queue.arm(job);
  expire();
  await flush();
  assert.equal(queue.has("t1"), false);
  assert.equal(committed(), 0);
  assert.deepEqual(failures, [
    { status: 500, message: "Le serveur n’a pas répondu." },
  ]);
});

test("Un 403 restaure l’élément avec le message du serveur", async () => {
  const { queue, expire, failures } = harness(async () => {
    throw Object.assign(new Error("Vous ne pouvez pas supprimer cet élément."), {
      status: 403,
    });
  });
  queue.arm(job);
  expire();
  await flush();
  assert.equal(queue.has("t1"), false);
  assert.equal(failures[0]?.status, 403);
  assert.match(failures[0]?.message ?? "", /ne pouvez pas supprimer/);
});

test("Le départ de la page retire le minuteur sans renvoyer plus tard", async () => {
  const sent: string[] = [];
  const { queue } = harness(async (path) => {
    sent.push(path);
  });
  queue.arm(job);
  assert.deepEqual(queue.takePending(), [job]);
  assert.equal(queue.has("t1"), true);
  assert.equal(queue.take("t1"), null);
  await flush();
  assert.deepEqual(sent, []);
});

test("Le masquage optimiste retire tâche, séquence, plage et document", () => {
  const state = hideFromDashboard(
    {
      tasks: [{ id: "t" }, { id: "keep" }],
      timeWindows: [{ id: "w" }],
      commonDocs: [{ id: "d" }],
      emissions: [
        {
          tasks: [{ id: "t" }],
          sequences: [{ id: "s" }, { id: "s2" }],
          docs: [{ id: "d2" }],
        },
      ],
    },
    new Set(["t", "s", "w", "d"]),
  );
  assert.deepEqual(state.tasks.map((item) => item.id), ["keep"]);
  assert.deepEqual(state.timeWindows, []);
  assert.deepEqual(state.commonDocs, []);
  assert.deepEqual(state.emissions[0]?.tasks, []);
  assert.deepEqual(state.emissions[0]?.sequences.map((item) => item.id), ["s2"]);
  assert.deepEqual(state.emissions[0]?.docs.map((item) => item.id), ["d2"]);
});
