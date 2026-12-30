import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availabilityGaps,
  calendarDaysUntil,
  myOpenTasks,
  publicationActions,
} from "../src/lib/overview";
import type {
  Availability,
  PublicationItem,
  Task,
  TimeWindow,
} from "../src/lib/types";

const task = (patch: Partial<Task>): Task =>
  ({
    id: "t",
    title: "Tâche",
    assigneeId: "me",
    status: "TODO",
    dueDate: "2026-12-10",
    emissionId: null,
    category: "PREP",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...patch,
  }) as Task;

const publication = (patch: Partial<PublicationItem>): PublicationItem =>
  ({
    id: "p",
    title: "Publication",
    status: "DRAFT",
    ownerId: "me",
    publishDate: null,
    network: "INSTAGRAM",
    content: "",
    publishTime: null,
    emissionId: null,
    validatedBy: null,
    validatedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    media: [],
    comments: [],
    ...patch,
  }) as PublicationItem;

test("Un enregistrement le jour même compte zéro jour, même tard le soir", () => {
  const now = new Date(2026, 11, 9, 23, 30).getTime();
  assert.equal(calendarDaysUntil("2026-12-09", now), 0);
  assert.equal(calendarDaysUntil("2026-12-10", now), 1);
  assert.equal(calendarDaysUntil("2026-12-08", now), -1);
});

test("Les tâches ouvertes du membre se séparent entre retard et à venir", () => {
  const { late, upcoming } = myOpenTasks(
    [
      task({ id: "late", dueDate: "2026-12-08" }),
      task({ id: "today", dueDate: "2026-12-09" }),
      task({ id: "later", dueDate: "2026-12-20" }),
      task({ id: "done", status: "DONE", dueDate: "2026-12-01" }),
      task({ id: "other", assigneeId: "else", dueDate: "2026-12-08" }),
      task({ id: "open", dueDate: null }),
    ],
    "me",
    "2026-12-09",
  );
  assert.deepEqual(
    late.map((item) => item.id),
    ["late"],
  );
  assert.deepEqual(
    upcoming.map((item) => item.id).sort(),
    ["open", "today"],
  );
});

test("La validation n’est une action que pour un admin", () => {
  const publications = [
    publication({ id: "review", status: "REVIEW", ownerId: "else" }),
    publication({ id: "draft", status: "DRAFT", ownerId: "me" }),
    publication({ id: "foreign", status: "DRAFT", ownerId: "else" }),
    publication({
      id: "due",
      status: "SCHEDULED",
      ownerId: "me",
      publishDate: "2026-12-09",
    }),
  ];
  assert.deepEqual(
    publicationActions(publications, "me", false, "2026-12-09").map(
      (item) => item.kind + ":" + item.publication.id,
    ),
    ["publish:due", "continue:draft"],
  );
  assert.deepEqual(
    publicationActions(publications, "me", true, "2026-12-09").map(
      (item) => item.publication.id,
    ),
    ["review", "due", "draft"],
  );
});

test("Un jour sans aucune saisie est un trou de disponibilité", () => {
  const availability = [
    { memberId: "me", date: "2026-12-09", slot: "SOIR", status: "NO" },
  ] as Availability[];
  const windows = [
    { memberId: "me", date: "2026-12-11" },
  ] as TimeWindow[];
  assert.deepEqual(
    availabilityGaps(
      "me",
      ["2026-12-09", "2026-12-10", "2026-12-11"],
      availability,
      windows,
    ),
    ["2026-12-10"],
  );
});
