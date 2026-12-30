import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  emissionDeletionNotice,
  episodeMatchesQuery,
  sortEpisodesByDate,
} from "../src/lib/episode-list";

const episodes = [
  { id: "late", title: "Sans date", number: 3, date: null, time: null },
  { id: "soon", title: "Bientôt", number: 2, date: "2026-12-18", time: "19:30" },
  { id: "far", title: "Plus tard", number: 9, date: "2027-01-04", time: "10:00" },
  { id: "same", title: "Même jour", number: 1, date: "2026-12-18", time: "09:00" },
];

test("Les émissions se trient par date, sans date en dernier", () => {
  assert.deepEqual(
    sortEpisodesByDate(episodes, "date-asc").map((item) => item.id),
    ["same", "soon", "far", "late"],
  );
  assert.deepEqual(
    sortEpisodesByDate(episodes, "date-desc").map((item) => item.id),
    ["far", "soon", "same", "late"],
  );
});

test("La recherche porte sur le titre, le numéro et la description", () => {
  assert.equal(
    episodeMatchesQuery(
      { title: "Les coulisses", number: 12, description: "Le matériel" },
      "coul",
    ),
    true,
  );
  assert.equal(
    episodeMatchesQuery(
      { title: "Les coulisses", number: 12, description: null },
      "12",
    ),
    true,
  );
  assert.equal(
    episodeMatchesQuery(
      { title: "Les coulisses", number: 12, description: "Studio" },
      "zzz",
    ),
    false,
  );
  assert.equal(
    episodeMatchesQuery({ title: "A", number: null, description: "" }, "  "),
    true,
  );
});

test("La suppression d’une émission cite les cascades Prisma", () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const emission = schema.slice(
    schema.indexOf("model Emission"),
    schema.indexOf("model Availability"),
  );
  assert.match(emission, /sequences\s+Sequence\[\]/);
  assert.match(emission, /tasks\s+Task\[\]/);
  assert.match(emission, /docs\s+Doc\[\]/);
  assert.match(schema, /EmissionSequences[\s\S]*onDelete: Cascade/);
  assert.match(schema, /EmissionTasks[\s\S]*onDelete: Cascade/);
  assert.match(schema, /EmissionDocs[\s\S]*onDelete: Cascade/);
  assert.match(schema, /EmissionPublications[\s\S]*onDelete: SetNull/);
  assert.match(emissionDeletionNotice, /séquences/i);
  assert.match(emissionDeletionNotice, /tâches/);
  assert.match(emissionDeletionNotice, /documents/);
  assert.match(emissionDeletionNotice, /publications/i);
  assert.equal(emissionDeletionNotice.includes("publications liées sont supprim"), false);
});
