import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canEditPublication,
  canTransition,
  nextStatuses,
  resolveStatusUpdate,
} from "../src/lib/publications";

test("Préparer et soumettre en validation est réservé au responsable ou à un admin ; seul un admin valide", () => {
  assert.equal(
    canTransition("DRAFT", "PREPARING", { isAdmin: false, isOwner: false }),
    false,
  );
  assert.equal(
    canTransition("DRAFT", "PREPARING", { isAdmin: false, isOwner: true }),
    true,
  );
  assert.equal(
    canTransition("PREPARING", "REVIEW", { isAdmin: false, isOwner: false }),
    false,
  );
  assert.equal(
    canTransition("PREPARING", "REVIEW", { isAdmin: false, isOwner: true }),
    true,
  );
  assert.equal(
    canTransition("PREPARING", "REVIEW", { isAdmin: true, isOwner: false }),
    true,
  );
  assert.equal(
    canTransition("REVIEW", "VALIDATED", { isAdmin: false, isOwner: true }),
    false,
  );
  assert.equal(
    canTransition("REVIEW", "VALIDATED", { isAdmin: true, isOwner: false }),
    true,
  );
  assert.equal(
    canTransition("VALIDATED", "REVIEW", { isAdmin: false, isOwner: false }),
    false,
  );
  assert.equal(
    canTransition("VALIDATED", "REVIEW", { isAdmin: false, isOwner: true }),
    true,
  );
});

test("Le retour depuis REVIEW vers DRAFT ou PREPARING est réservé aux admins", () => {
  assert.equal(
    canTransition("REVIEW", "DRAFT", { isAdmin: false, isOwner: true }),
    false,
  );
  assert.equal(
    canTransition("REVIEW", "PREPARING", { isAdmin: true, isOwner: false }),
    true,
  );
});

test("SCHEDULED exige une date et le responsable ou un admin", () => {
  assert.equal(
    canTransition("VALIDATED", "SCHEDULED", {
      isAdmin: false,
      isOwner: false,
      hasDate: false,
    }),
    false,
  );
  assert.equal(
    canTransition("VALIDATED", "SCHEDULED", {
      isAdmin: false,
      isOwner: false,
      hasDate: true,
    }),
    false,
  );
  assert.equal(
    canTransition("VALIDATED", "SCHEDULED", {
      isAdmin: false,
      isOwner: true,
      hasDate: false,
    }),
    false,
  );
  assert.equal(
    canTransition("VALIDATED", "SCHEDULED", {
      isAdmin: false,
      isOwner: true,
      hasDate: true,
    }),
    true,
  );
  assert.equal(
    canTransition("VALIDATED", "SCHEDULED", {
      isAdmin: true,
      isOwner: false,
      hasDate: true,
    }),
    true,
  );
});

test("PUBLISHED et CANCELED sont réservés au responsable ou à un admin", () => {
  assert.equal(
    canTransition("SCHEDULED", "PUBLISHED", { isAdmin: false, isOwner: false }),
    false,
  );
  assert.equal(
    canTransition("SCHEDULED", "PUBLISHED", { isAdmin: false, isOwner: true }),
    true,
  );
  assert.equal(
    canTransition("DRAFT", "CANCELED", { isAdmin: false, isOwner: false }),
    false,
  );
  assert.equal(
    canTransition("DRAFT", "CANCELED", { isAdmin: false, isOwner: true }),
    true,
  );
  assert.equal(
    canTransition("PUBLISHED", "CANCELED", { isAdmin: true, isOwner: true }),
    false,
  );
});

test("nextStatuses calcule les boutons autorisés selon le rôle", () => {
  assert.deepEqual(
    nextStatuses("REVIEW", { isAdmin: false, isOwner: true }),
    ["CANCELED"],
  );
  assert.deepEqual(
    nextStatuses("REVIEW", { isAdmin: true, isOwner: false }),
    ["DRAFT", "PREPARING", "VALIDATED", "CANCELED"],
  );
  assert.deepEqual(
    nextStatuses("VALIDATED", { isAdmin: false, isOwner: false, hasDate: true }),
    [],
  );
  assert.deepEqual(
    nextStatuses("VALIDATED", { isAdmin: false, isOwner: true, hasDate: true }),
    ["REVIEW", "SCHEDULED", "PUBLISHED", "CANCELED"],
  );
  assert.deepEqual(nextStatuses("DRAFT", { isAdmin: false, isOwner: false }), []);
  assert.deepEqual(nextStatuses("DRAFT", { isAdmin: false, isOwner: true }), [
    "PREPARING",
    "REVIEW",
    "CANCELED",
  ]);
});

test("Une modification de contenu validé renvoie en validation et refuse une publication immédiate", () => {
  assert.deepEqual(
    resolveStatusUpdate({
      from: "VALIDATED",
      requested: "PUBLISHED",
      touchesContent: true,
      isAdmin: false,
      isOwner: true,
      hasDate: true,
    }),
    { ok: false, message: "Une modification renvoie la publication en validation." },
  );
  assert.deepEqual(
    resolveStatusUpdate({
      from: "SCHEDULED",
      touchesContent: true,
      isAdmin: false,
      isOwner: true,
      hasDate: true,
    }),
    { ok: true, status: "REVIEW" },
  );
  assert.deepEqual(
    resolveStatusUpdate({
      from: "VALIDATED",
      requested: "PUBLISHED",
      touchesContent: false,
      isAdmin: false,
      isOwner: true,
      hasDate: true,
    }),
    { ok: true, status: "PUBLISHED" },
  );
  assert.deepEqual(
    resolveStatusUpdate({
      from: "VALIDATED",
      requested: "PUBLISHED",
      touchesContent: true,
      isAdmin: true,
      isOwner: false,
      hasDate: true,
    }),
    { ok: true, status: "PUBLISHED" },
  );
  assert.deepEqual(
    resolveStatusUpdate({
      from: "REVIEW",
      requested: "VALIDATED",
      touchesContent: false,
      isAdmin: false,
      isOwner: true,
      hasDate: true,
    }),
    { ok: false, message: "Changement de statut refusé." },
  );
});

test("Seul le responsable ou un admin peut modifier une publication", () => {
  assert.equal(canEditPublication({ isAdmin: false, isOwner: false }), false);
  assert.equal(canEditPublication({ isAdmin: false, isOwner: true }), true);
  assert.equal(canEditPublication({ isAdmin: true, isOwner: false }), true);
});
