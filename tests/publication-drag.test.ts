import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canDragPublication,
  canDropOnStatus,
  publicationDragAnnouncement,
  publicationDragInstructions,
} from "../src/lib/publication-drag";

const owner = { isAdmin: false, isOwner: true, hasDate: true };
const stranger = { isAdmin: false, isOwner: false, hasDate: true };
const admin = { isAdmin: true, isOwner: false, hasDate: true };

test("Seul le responsable ou un admin peut déplacer une publication", () => {
  assert.equal(canDragPublication(owner), true);
  assert.equal(canDragPublication(admin), true);
  assert.equal(canDragPublication(stranger), false);
});

test("Le glisser vers une colonne suit les transitions autorisées", () => {
  assert.equal(canDropOnStatus("DRAFT", "REVIEW", owner), true);
  assert.equal(canDropOnStatus("REVIEW", "VALIDATED", owner), false);
  assert.equal(canDropOnStatus("REVIEW", "VALIDATED", admin), true);
  assert.equal(
    canDropOnStatus("VALIDATED", "SCHEDULED", { ...owner, hasDate: false }),
    false,
  );
  assert.equal(canDropOnStatus("VALIDATED", "SCHEDULED", owner), true);
  assert.equal(canDropOnStatus("DRAFT", "DRAFT", owner), false);
  assert.equal(canDropOnStatus("PUBLISHED", "DRAFT", stranger), false);
  assert.equal(canDropOnStatus("SCHEDULED", "REVIEW", admin), true);
  assert.equal(canDropOnStatus("SCHEDULED", "DRAFT", owner), false);
});

test("Les annonces de glisser-déposer sont en français", () => {
  assert.match(publicationDragInstructions.draggable, /Espace/);
  assert.equal(
    publicationDragInstructions.draggable.includes("Press space"),
    false,
  );
  assert.equal(
    publicationDragAnnouncement("start", "Teaser"),
    "Publication saisie : Teaser.",
  );
  assert.match(
    publicationDragAnnouncement("over", "Teaser", "Validée"),
    /au-dessus de Validée/,
  );
  assert.match(
    publicationDragAnnouncement("end", "Teaser", "12 décembre"),
    /déposée sur 12 décembre/,
  );
  assert.match(publicationDragAnnouncement("cancel", "Teaser"), /annulé/);
});
