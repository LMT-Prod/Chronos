import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMutation } from "../src/lib/state-patch";
import type {
  Episode,
  PublicationItem,
  State,
  Task,
} from "../src/lib/types";

function task(partial: Partial<Task> & Pick<Task, "id" | "title">): Task {
  return {
    emissionId: null,
    category: "PREP",
    assigneeId: null,
    status: "TODO",
    dueDate: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...partial,
  } as Task;
}

function episode(partial: Partial<Episode> & Pick<Episode, "id" | "title">): Episode {
  return {
    number: 1,
    date: null,
    time: null,
    status: "IDEA",
    description: null,
    fcValidated: false,
    fcValidatedBy: null,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    tasks: [],
    sequences: [],
    docs: [],
    ...partial,
  } as Episode;
}

function base(): State {
  const open = task({ id: "t1", title: "Écrire", emissionId: "e1", assigneeId: "m1" });
  return {
    currentMemberId: "m1",
    timeWindows: [
      {
        id: "w1",
        memberId: "m1",
        date: "2026-12-15",
        startMinute: 600,
        endMinute: 660,
        status: "YES",
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
      },
    ],
    members: [
      {
        id: "m1",
        name: "Léo",
        role: "ADMIN",
        color: "#f43f5e",
        discordId: null,
        active: true,
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
      },
    ],
    emissions: [
      episode({
        id: "e1",
        title: "Coulisses",
        tasks: [open],
        sequences: [
          {
            id: "s1",
            emissionId: "e1",
            order: 0,
            title: "Intro",
            duration: 5,
            notes: null,
          },
        ],
        docs: [
          {
            id: "d1",
            emissionId: "e1",
            title: "Brief",
            url: "https://example.com/brief",
            type: "BRIEF",
            createdAt: new Date("2026-01-01"),
          },
        ],
      }),
    ],
    tasks: [open],
    availability: [],
    settings: { discord_channel_name: "général" },
    commonDocs: [
      {
        id: "c1",
        emissionId: null,
        title: "Charte",
        url: "https://example.com/charte",
        type: "DOC",
        createdAt: new Date("2026-01-01"),
      },
    ],
    publications: [
      {
        id: "p1",
        title: "Teaser",
        content: null,
        network: "INSTAGRAM",
        status: "DRAFT",
        publishDate: "2026-12-20",
        publishTime: null,
        ownerId: "m1",
        emissionId: null,
        validatedBy: null,
        validatedAt: null,
        createdAt: new Date("2026-01-01"),
        updatedAt: new Date("2026-01-01"),
        media: [],
        comments: [],
      } as PublicationItem,
    ],
  };
}

test("une modification de tâche met à jour l’état sans toucher aux publications", () => {
  const state = base();
  const next = applyMutation(
    state,
    "tasks/t1",
    "PATCH",
    task({ id: "t1", title: "Réécrire", emissionId: "e1", status: "DOING" }),
  );
  assert.equal(next.publications, state.publications);
  assert.equal(next.tasks[0].title, "Réécrire");
  assert.equal(next.tasks[0].status, "DOING");
  assert.equal(next.emissions[0].tasks[0].title, "Réécrire");
  assert.equal(next.timeWindows, state.timeWindows);
});

test("une suppression retire l’élément des deux listes", () => {
  const state = base();
  const next = applyMutation(state, "tasks/t1", "DELETE", { success: true });
  assert.equal(next.tasks.length, 0);
  assert.equal(next.emissions[0].tasks.length, 0);
  assert.equal(next.publications, state.publications);
});

test("un correctif d’émission garde le fil conducteur et ignore les notifications", () => {
  const state = base();
  const next = applyMutation(state, "emissions/e1", "PATCH", {
    ...state.emissions[0],
    title: "Nouveau titre",
    notifications: { channelSent: true },
  });
  assert.equal(next.emissions[0].title, "Nouveau titre");
  assert.equal(next.emissions[0].sequences[0].title, "Intro");
  assert.equal("notifications" in next.emissions[0], false);
  assert.equal(next.tasks, state.tasks);
});

test("créer une émission ajoute un épisode vide", () => {
  const state = base();
  const next = applyMutation(state, "emissions", "POST", {
    id: "e2",
    title: "Idée",
    number: null,
    date: null,
    time: null,
    status: "IDEA",
    description: null,
    fcValidated: false,
    fcValidatedBy: null,
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-15T00:00:00.000Z",
  });
  assert.equal(next.emissions[0].id, "e2");
  assert.deepEqual(next.emissions[0].sequences, []);
  assert.equal(next.emissions[1].id, "e1");
});

test("réordonner les séquences ne recharge pas le reste", () => {
  const state = base();
  const next = applyMutation(state, "sequences/reorder", "POST", [
    {
      id: "s2",
      emissionId: "e1",
      order: 0,
      title: "Sujet",
      duration: 10,
      notes: null,
    },
    {
      id: "s1",
      emissionId: "e1",
      order: 1,
      title: "Intro",
      duration: 5,
      notes: null,
    },
  ]);
  assert.deepEqual(
    next.emissions[0].sequences.map((item) => item.id),
    ["s2", "s1"],
  );
  assert.equal(next.publications, state.publications);
  assert.equal(next.members, state.members);
});

test("un commentaire s’ajoute à sa publication", () => {
  const state = base();
  const next = applyMutation(state, "publications/p1/comments", "POST", {
    id: "k1",
    publicationId: "p1",
    authorId: "m1",
    authorName: "Léo",
    content: "Vu",
    createdAt: "2026-12-15T12:00:00.000Z",
  });
  assert.equal(next.publications[0].comments[0].content, "Vu");
  assert.equal(next.tasks, state.tasks);
  const removed = applyMutation(
    next,
    "publications/comments/k1",
    "DELETE",
    { success: true },
  );
  assert.equal(removed.publications[0].comments.length, 0);
});

test("un lot de plages remplace uniquement les créneaux", () => {
  const state = base();
  const windows = [
    {
      id: "w2",
      memberId: "m1",
      date: "2026-12-16",
      startMinute: 720,
      endMinute: 780,
      status: "MAYBE",
      createdAt: "2026-12-15T00:00:00.000Z",
      updatedAt: "2026-12-15T00:00:00.000Z",
    },
  ];
  const next = applyMutation(state, "time-windows/batch", "POST", windows);
  assert.equal(next.timeWindows.length, 1);
  assert.equal(next.timeWindows[0].id, "w2");
  assert.equal(next.emissions, state.emissions);
});

test("les réglages fusionnent la réponse sans effacer les autres clés", () => {
  const state = base();
  const next = applyMutation(state, "settings", "POST", [
    { key: "discord_channel_name", value: "studio" },
  ]);
  assert.equal(next.settings.discord_channel_name, "studio");
  assert.equal(next.members, state.members);
});

test("retirer un membre détache ses tâches et ses publications", () => {
  const state = base();
  const next = applyMutation(state, "members/m1", "DELETE", { id: "m1" });
  assert.equal(next.members.length, 0);
  assert.equal(next.tasks[0].assigneeId, null);
  assert.equal(next.emissions[0].tasks[0].assigneeId, null);
  assert.equal(next.publications[0].ownerId, null);
  assert.equal(next.timeWindows.length, 0);
});
