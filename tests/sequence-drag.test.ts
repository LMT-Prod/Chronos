import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sequenceDragAnnouncement,
  sequenceDragInstructions,
} from "../src/lib/sequence-drag";
import { publicationDragInstructions } from "../src/lib/publication-drag";

test("Les annonces de réordonnancement sont en français", () => {
  assert.match(sequenceDragInstructions.draggable, /Espace/);
  assert.match(sequenceDragInstructions.draggable, /Échap/);
  assert.equal(sequenceDragInstructions.draggable.includes("Press space"), false);
  assert.equal(sequenceDragInstructions.draggable.includes("Picked up"), false);
  assert.equal(
    sequenceDragAnnouncement("start", "Cold open"),
    "Séquence saisie : Cold open.",
  );
  assert.equal(
    sequenceDragAnnouncement("over", "Cold open", "Intro"),
    "Cold open au-dessus de Intro.",
  );
  assert.equal(
    sequenceDragAnnouncement("end", "Cold open", "Intro"),
    "Cold open déposée sur Intro.",
  );
  assert.match(sequenceDragAnnouncement("cancel", "Cold open"), /annulé/);
  assert.equal(sequenceDragAnnouncement("over", "Cold open"), "Aucune cible.");
  assert.match(
    sequenceDragAnnouncement("end", "Cold open"),
    /Déplacement annulé/,
  );
});

test("Les consignes de séquence reprennent celles des publications", () => {
  assert.match(publicationDragInstructions.draggable, /une publication/);
  assert.match(sequenceDragInstructions.draggable, /une séquence/);
  assert.equal(
    publicationDragInstructions.draggable.replace("une publication", "une séquence"),
    sequenceDragInstructions.draggable,
  );
});
