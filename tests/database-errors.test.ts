import { test } from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import {
  databaseFailure,
  databaseUnavailableResponse,
} from "../src/lib/database-errors";
test("La saturation du pool est reconnue sans exposer le message de connexion", async () => {
  const error = new Prisma.PrismaClientInitializationError(
    "MaxClientsInSessionMode: max clients reached secret-example",
    "6.19.3",
  );
  const failure = databaseFailure(error);
  assert.deepEqual(failure, { code: "CONNECTION_LIMIT", retryable: true });
  const response = databaseUnavailableResponse(failure!);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const body = await response.text();
  assert.ok(!body.includes("secret-example"));
  assert.ok(body.includes("DATABASE_UNAVAILABLE"));
});
test("Les erreurs de connexion temporaires et les erreurs de configuration restent distinctes", () => {
  assert.deepEqual(
    databaseFailure(Object.assign(new Error(), { code: "P1017" })),
    { code: "P1017", retryable: true },
  );
  assert.deepEqual(
    databaseFailure(Object.assign(new Error(), { errorCode: "P1000" })),
    { code: "P1000", retryable: false },
  );
  assert.equal(
    databaseFailure(Object.assign(new Error(), { code: "P2002" })),
    null,
  );
});
