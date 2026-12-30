import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hashToken,
  newToken,
  constantEqual,
  trustedMutation,
  appOrigin,
} from "../src/lib/auth-security";
test("Les jetons sont aléatoires et seuls les condensats sont persistés", () => {
  const a = newToken(),
    b = newToken();
  assert.notEqual(a, b);
  assert.match(a, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(hashToken(a).length, 64);
  assert.notEqual(hashToken(a), a);
  assert.equal(constantEqual(a, a), true);
  assert.equal(constantEqual(a, b), false);
  assert.equal(constantEqual(a, a + "x"), false);
});
test("Les écritures refusent les origines étrangères et les origines absentes", () => {
  assert.equal(
    trustedMutation(
      new Request(appOrigin(), { headers: { origin: appOrigin() } }),
    ),
    true,
  );
  assert.equal(
    trustedMutation(
      new Request(appOrigin(), { headers: { origin: "https://evil.example" } }),
    ),
    false,
  );
  assert.equal(trustedMutation(new Request(appOrigin())), false);
});
