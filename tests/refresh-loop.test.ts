import { test } from "node:test";
import assert from "node:assert/strict";
import { createRefreshLoop } from "../src/lib/refresh-loop";

function harness(hiddenAtStart: boolean) {
  let hidden = hiddenAtStart;
  let timer: (() => void) | null = null;
  const calls: string[] = [];
  const listeners: Array<() => void> = [];
  const stop = createRefreshLoop({
    intervalMs: 60_000,
    refresh: () => calls.push("refresh"),
    isHidden: () => hidden,
    onVisibility: (listener) => {
      listeners.push(listener);
      return () => {
        const index = listeners.indexOf(listener);
        if (index >= 0) listeners.splice(index, 1);
      };
    },
    setInterval: (fn) => {
      timer = fn;
      return 1;
    },
    clearInterval: () => {
      timer = null;
    },
  });
  return {
    calls,
    stop,
    tick: () => timer?.(),
    hide() {
      hidden = true;
      for (const listener of [...listeners]) listener();
    },
    show() {
      hidden = false;
      for (const listener of [...listeners]) listener();
    },
    get armed() {
      return timer !== null;
    },
  };
}

test("le rafraîchissement s’arrête quand l’onglet est masqué et reprend au retour", () => {
  const loop = harness(false);
  assert.equal(loop.armed, true);
  assert.deepEqual(loop.calls, []);
  loop.tick();
  assert.deepEqual(loop.calls, ["refresh"]);
  loop.hide();
  assert.equal(loop.armed, false);
  assert.deepEqual(loop.calls, ["refresh"]);
  loop.show();
  assert.deepEqual(loop.calls, ["refresh", "refresh"]);
  assert.equal(loop.armed, true);
  loop.stop();
  assert.equal(loop.armed, false);
  loop.tick();
  assert.deepEqual(loop.calls, ["refresh", "refresh"]);
});

test("un onglet déjà masqué n’arme pas le délai", () => {
  const loop = harness(true);
  assert.equal(loop.armed, false);
  assert.deepEqual(loop.calls, []);
  loop.show();
  assert.equal(loop.calls.length, 1);
  assert.equal(loop.armed, true);
  loop.stop();
});
