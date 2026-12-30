import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shouldDeployMigrations } from "../scripts/vercel-build.mjs";

test("les migrations Vercel ne partent qu’en production", () => {
  assert.equal(shouldDeployMigrations("production"), true);
  for (const env of ["preview", "development", "Production", "", undefined])
    assert.equal(shouldDeployMigrations(env), false);
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
    scripts: Record<string, string>;
  };
  assert.equal(pkg.scripts["build:vercel"], "node scripts/vercel-build.mjs");
  assert.equal(pkg.scripts["build:vercel"].includes("db:deploy"), false);
  const source = readFileSync("scripts/vercel-build.mjs", "utf8");
  assert.match(source, /shouldDeployMigrations/);
  assert.match(source, /migrate deploy/);
});
