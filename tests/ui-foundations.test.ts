import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availabilityHref,
  availabilityMondayFromParam,
  availabilityViewFromParam,
  currentMonday,
  shiftMonday,
  emissionHref,
  tabFromParam,
  tabHref,
  tabIds,
  taskFilterFromParam,
  tasksHref,
  teamHref,
  teamSectionFromParam,
  weekDatesFromMonday,
} from "../src/lib/navigation";
import {
  availabilityStatus,
  destructiveButtonClass,
  emissionStatus,
  publicationStatus,
  statusEntry,
  validationStatus,
} from "../src/lib/status";
import { WEBHOOK_MAX_LENGTH } from "../src/lib/discord-limits";
import { networks } from "../src/lib/types";

test("L’onglet inconnu retombe sur la vue d’ensemble", () => {
  assert.equal(tabFromParam(undefined), "apercu");
  assert.equal(tabFromParam("inconnu"), "apercu");
  assert.equal(tabFromParam(["emissions", "equipe"]), "emissions");
  assert.equal(tabHref("apercu"), "/");
  assert.equal(tabHref("publications"), "/?onglet=publications");
  assert.equal(tabIds.length, 6);
  assert.equal(taskFilterFromParam(undefined), "moi");
  assert.equal(taskFilterFromParam("retard"), "retard");
  assert.equal(taskFilterFromParam("inconnu"), "moi");
  assert.equal(tasksHref("moi"), "/?taches=moi#taches");
  assert.equal(tasksHref("tous"), "/?taches=tous#taches");
  assert.equal(emissionHref("ep-12"), "/?onglet=emissions&emission=ep-12");
  assert.equal(emissionHref(), "/?onglet=emissions");
});

test("Le sous-onglet Accès est réservé aux admins", () => {
  assert.equal(teamSectionFromParam("acces", true), "acces");
  assert.equal(teamSectionFromParam("acces", false), "membres");
  assert.equal(teamSectionFromParam(["acces"], false), "membres");
  assert.equal(teamSectionFromParam("membres", true), "membres");
  assert.equal(teamSectionFromParam("inconnu", true), "membres");
  assert.equal(teamHref("membres"), "/?onglet=equipe");
  assert.equal(teamHref("acces"), "/?onglet=equipe&section=acces");
});

test("La vue et la semaine des disponibilités tiennent dans l’URL", () => {
  const now = new Date("2026-12-16T15:00:00");
  assert.equal(currentMonday(now), "2026-12-14");
  assert.equal(availabilityViewFromParam(undefined), "equipe");
  assert.equal(availabilityViewFromParam("horaire"), "horaire");
  assert.equal(availabilityViewFromParam("inconnu"), "equipe");
  assert.equal(availabilityMondayFromParam("2026-12-18", now), "2026-12-14");
  assert.equal(availabilityMondayFromParam("2026-02-31", now), "2026-12-14");
  assert.equal(shiftMonday("2026-12-14", 1), "2026-12-21");
  assert.deepEqual(weekDatesFromMonday("2026-12-14").slice(0, 2), [
    "2026-12-14",
    "2026-12-15",
  ]);
  assert.equal(
    availabilityHref("horaire", "2026-12-21", now),
    "/?onglet=disponibilites&vue=horaire&semaine=2026-12-21",
  );
  assert.equal(
    availabilityHref("equipe", "2026-12-14", now),
    "/?onglet=disponibilites",
  );
});

test("Chaque statut connu a un ton et un libellé", () => {
  for (const status of Object.keys(emissionStatus)) {
    const entry = statusEntry("emission", status);
    assert.ok(entry.label.length > 0);
    assert.equal(typeof entry.icon, "object");
    assert.ok(entry.badge.includes("border-"));
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(entry.label), false);
  }
  for (const status of Object.keys(publicationStatus)) {
    const entry = statusEntry("publication", status);
    assert.equal(entry.label.length > 0, true);
    assert.equal(typeof entry.icon, "object");
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(entry.label), false);
  }
  assert.equal(availabilityStatus.YES.tone, "success");
  assert.equal(availabilityStatus.MAYBE.tone, "warning");
  assert.equal(availabilityStatus.NO.tone, "danger");
  assert.equal(emissionStatus.RECORDED.tone, "brand");
  assert.equal(publicationStatus.CANCELED.tone, "danger");
  assert.equal(validationStatus.VALIDATED.tone, "success");
  assert.equal(validationStatus.PENDING.tone, "warning");
  assert.match(statusEntry("validation", "VALIDATED").label, /validé/i);
  assert.match(statusEntry("validation", "PENDING").badge, /warning/);
  assert.equal(typeof availabilityStatus.YES.icon, "object");
  assert.equal(networks.X, "X");
  assert.match(destructiveButtonClass, /text-destructive/);
  assert.equal(destructiveButtonClass.includes("rose"), false);
  assert.equal(WEBHOOK_MAX_LENGTH, 1900);
});
