import { test } from "node:test";
import assert from "node:assert/strict";
import { HttpError, publicErrorResponse } from "../src/lib/http-error";

test("une erreur de base reste un 503, un bug devient un 500 sans détail", async () => {
  const logs: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    logs.push(args);
  };
  try {
    const down = publicErrorResponse(
      Object.assign(new Error("pool saturé"), { code: "P1001" }),
    );
    assert.equal(down.status, 503);
    const downBody = await down.json();
    assert.equal(downBody.code, "DATABASE_UNAVAILABLE");
    assert.equal(downBody.error.includes("pool saturé"), false);

    const bug = publicErrorResponse(new Error("secret stack"));
    assert.equal(bug.status, 500);
    const bugBody = await bug.json();
    assert.equal(bugBody.error, "Erreur interne du serveur.");
    assert.equal(JSON.stringify(bugBody).includes("secret stack"), false);
    assert.ok(logs.some((line) => line.some((part) => String(part).includes("secret stack"))));

    const denied = publicErrorResponse(new HttpError(403, "Action réservée aux admins."));
    assert.equal(denied.status, 403);
    assert.equal((await denied.json()).error, "Action réservée aux admins.");
  } finally {
    console.error = original;
  }
});
