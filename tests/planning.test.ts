import { test } from "node:test";
import assert from "node:assert/strict";
import {
  timeWindowSchema,
  moveWindow,
  resizeWindow,
  nudgeTimeWindow,
  commonWindows,
  presetPlan,
  declarePreset,
  copyWeekPlan,
  teamCell,
  heatLevel,
  planningKeyCommand,
  presetCoverage,
} from "../src/lib/planning";
import type { Member, TimeWindow } from "../src/lib/types";
const base = {
  date: "2026-10-30",
  startMinute: 600,
  endMinute: 660,
  status: "YES",
};
test("Les horaires doivent être réels, ordonnés et alignés sur 15 minutes", () => {
  assert.equal(timeWindowSchema.safeParse(base).success, true);
  for (const patch of [
    { date: "2026-02-30" },
    { startMinute: 660 },
    { startMinute: 601 },
    { endMinute: 1441 },
    { endMinute: 590 },
  ])
    assert.equal(
      timeWindowSchema.safeParse({ ...base, ...patch }).success,
      false,
    );
  assert.equal(
    timeWindowSchema.safeParse({ ...base, startMinute: 1425, endMinute: 1440 })
      .success,
    true,
  );
});
test("Déplacer conserve la durée et borne les heures à la journée", () => {
  assert.deepEqual(moveWindow(600, 660, 17), {
    startMinute: 615,
    endMinute: 675,
  });
  assert.deepEqual(moveWindow(600, 660, -1000), {
    startMinute: 0,
    endMinute: 60,
  });
  assert.deepEqual(moveWindow(600, 660, 1500), {
    startMinute: 1380,
    endMinute: 1440,
  });
});
test("Redimensionner garde une durée minimale de 15 minutes", () => {
  assert.deepEqual(resizeWindow(600, 660, 100, "start"), {
    startMinute: 645,
    endMinute: 660,
  });
  assert.deepEqual(resizeWindow(600, 660, -100, "end"), {
    startMinute: 600,
    endMinute: 615,
  });
  assert.deepEqual(resizeWindow(600, 660, 2000, "end"), {
    startMinute: 600,
    endMinute: 1440,
  });
});
test("Le clavier déplace d’un quart d’heure ou d’un jour, et Maj redimensionne", () => {
  const days = ["2026-12-07", "2026-12-08", "2026-12-09"];
  const slot = { date: "2026-12-08", startMinute: 600, endMinute: 660 };
  assert.deepEqual(nudgeTimeWindow(slot, days, "ArrowDown", false), {
    date: "2026-12-08",
    startMinute: 615,
    endMinute: 675,
  });
  assert.deepEqual(nudgeTimeWindow(slot, days, "ArrowLeft", false), {
    date: "2026-12-07",
    startMinute: 600,
    endMinute: 660,
  });
  assert.equal(nudgeTimeWindow(slot, days, "ArrowLeft", true)?.date, "2026-12-07");
  assert.equal(
    nudgeTimeWindow(
      { date: "2026-12-07", startMinute: 600, endMinute: 660 },
      days,
      "ArrowLeft",
      false,
    ),
    null,
  );
  assert.deepEqual(nudgeTimeWindow(slot, days, "ArrowUp", true), {
    date: "2026-12-08",
    startMinute: 585,
    endMinute: 660,
  });
  assert.deepEqual(nudgeTimeWindow(slot, days, "ArrowDown", true), {
    date: "2026-12-08",
    startMinute: 600,
    endMinute: 675,
  });
  assert.equal(
    nudgeTimeWindow(
      { date: "2026-12-08", startMinute: 0, endMinute: 60 },
      days,
      "ArrowUp",
      false,
    ),
    null,
  );
});
test("Les créneaux communs exigent un chevauchement réel et des personnes distinctes", () => {
  const members = [
    { id: "a", active: true },
    { id: "b", active: true },
    { id: "c", active: true },
    { id: "d", active: false },
  ] as Member[];
  const windows = [
    { ...base, id: "1", memberId: "a" },
    { ...base, id: "2", memberId: "a" },
    { ...base, id: "3", memberId: "b", startMinute: 630, endMinute: 690 },
    { ...base, id: "4", memberId: "c", status: "MAYBE" },
    { ...base, id: "5", memberId: "d" },
  ] as TimeWindow[];
  assert.deepEqual(commonWindows(members, windows), [
    { date: base.date, startMinute: 630, endMinute: 660, count: 2 },
  ]);
});

test("Les horaires se répartissent dans les périodes sans dépasser leurs bornes", async () => {
  const { windowsForSlot } = await import("../src/lib/planning");
  const window = {
    id: "w",
    memberId: "m",
    date: "2026-11-02",
    startMinute: 600,
    endMinute: 840,
    status: "YES",
  } as TimeWindow;
  const windows = [window];
  assert.deepEqual(
    windowsForSlot(windows, "m", window.date, "MATIN").map((w) => [
      w.startMinute,
      w.endMinute,
      w.status,
    ]),
    [[600, 720, "YES"]],
  );
  assert.deepEqual(
    windowsForSlot(windows, "m", window.date, "APRES_MIDI").map((w) => [
      w.startMinute,
      w.endMinute,
    ]),
    [[720, 840]],
  );
  assert.deepEqual(windowsForSlot(windows, "m", window.date, "SOIR"), []);
  assert.deepEqual(windowsForSlot(windows, "other", window.date, "MATIN"), []);
  assert.deepEqual(windowsForSlot(windows, "m", "2026-11-03", "MATIN"), []);
  assert.deepEqual(windowsForSlot([], "m", window.date, "MATIN"), []);
});

test("Midi et 18 h appartiennent à la période suivante ; les statuts sont conservés", async () => {
  const { windowsForSlot } = await import("../src/lib/planning");
  for (const status of ["YES", "MAYBE", "NO"]) {
    const w = {
      id: "w",
      memberId: "m",
      date: "2026-11-02",
      startMinute: 720,
      endMinute: 1080,
      status,
    } as TimeWindow;
    assert.deepEqual(windowsForSlot([w], "m", w.date, "MATIN"), []);
    assert.deepEqual(windowsForSlot([w], "m", w.date, "SOIR"), []);
    assert.equal(
      windowsForSlot([w], "m", w.date, "APRES_MIDI")[0].status,
      status,
    );
    assert.equal(
      windowsForSlot(
        [{ ...w, startMinute: 1080, endMinute: 1440 }],
        "m",
        w.date,
        "SOIR",
      )[0].endMinute,
      1440,
    );
  }
});

test("La saisie rapide cycle Dispo, Peut-être, Indispo, puis efface", () => {
  const date = "2026-12-14";
  const created = presetPlan([], "me", date, "MATIN");
  assert.deepEqual(created.create, [
    { date, startMinute: 0, endMinute: 720, status: "YES" },
  ]);
  const yes = {
    id: "w",
    memberId: "me",
    date,
    startMinute: 0,
    endMinute: 720,
    status: "YES",
  };
  assert.deepEqual(presetPlan([yes], "me", date, "MATIN").update, [
    { id: "w", status: "MAYBE" },
  ]);
  assert.deepEqual(
    presetPlan([{ ...yes, status: "MAYBE" }], "me", date, "MATIN").update,
    [{ id: "w", status: "NO" }],
  );
  assert.deepEqual(
    presetPlan([{ ...yes, status: "NO" }], "me", date, "MATIN").delete,
    ["w"],
  );
});

test("Une plage précise bloque le préréglage ; la journée peut tout remplacer", () => {
  const partial = {
    id: "p",
    memberId: "me",
    date: "2026-12-14",
    startMinute: 540,
    endMinute: 720,
    status: "YES",
  };
  const blocked = presetPlan([partial], "me", partial.date, "MATIN");
  assert.equal(blocked.create.length, 0);
  assert.match(blocked.blocked ?? "", /planning horaire/);
  assert.equal(presetCoverage([partial], "me", partial.date, "MATIN"), "CUSTOM");
  const day = presetPlan([partial], "me", partial.date, "JOURNEE");
  assert.equal(day.needsReplace, true);
  const replaced = presetPlan([partial], "me", partial.date, "JOURNEE", true);
  assert.deepEqual(replaced.delete, ["p"]);
  assert.equal(replaced.create[0].endMinute, 1440);
  assert.deepEqual(declarePreset([partial], "me", partial.date, "MATIN").blocked?.length, blocked.blocked?.length);
  const maybe = { ...partial, startMinute: 0, endMinute: 720, status: "MAYBE" };
  assert.deepEqual(declarePreset([maybe], "me", maybe.date, "MATIN").update, [
    { id: "p", status: "YES" },
  ]);
});

test("Copier une semaine décale les dates et saute les chevauchements", () => {
  const source = ["2026-12-07", "2026-12-08"];
  const target = ["2026-12-14", "2026-12-15"];
  const windows = [
    {
      id: "a",
      memberId: "me",
      date: "2026-12-07",
      startMinute: 1080,
      endMinute: 1200,
      status: "MAYBE",
    },
    {
      id: "b",
      memberId: "me",
      date: "2026-12-08",
      startMinute: 600,
      endMinute: 660,
      status: "YES",
    },
    {
      id: "other",
      memberId: "you",
      date: "2026-12-07",
      startMinute: 0,
      endMinute: 60,
      status: "YES",
    },
    {
      id: "already",
      memberId: "me",
      date: "2026-12-15",
      startMinute: 600,
      endMinute: 720,
      status: "NO",
    },
  ];
  const plan = copyWeekPlan(windows, "me", source, target);
  assert.equal(plan.copied, 1);
  assert.equal(plan.skipped, 1);
  assert.deepEqual(plan.create, [
    {
      date: "2026-12-14",
      startMinute: 1080,
      endMinute: 1200,
      status: "MAYBE",
    },
  ]);
  assert.deepEqual(copyWeekPlan([], "me", source, target), {
    create: [],
    copied: 0,
    skipped: 0,
  });
});

test("La heatmap compte les dispos, ignore les inactifs et reprend l’ancienne tranche", () => {
  const members = [
    { id: "a", name: "A", active: true },
    { id: "b", name: "B", active: true },
    { id: "c", name: "C", active: false },
  ] as Member[];
  const windows = [
    {
      id: "1",
      memberId: "a",
      date: "2026-12-14",
      startMinute: 600,
      endMinute: 700,
      status: "YES",
    },
    {
      id: "2",
      memberId: "c",
      date: "2026-12-14",
      startMinute: 600,
      endMinute: 700,
      status: "YES",
    },
  ] as TimeWindow[];
  const legacy = [
    {
      memberId: "b",
      date: "2026-12-14",
      slot: "MATIN",
      status: "MAYBE",
    },
    {
      memberId: "a",
      date: "2026-12-14",
      slot: "MATIN",
      status: "NO",
    },
  ];
  const cell = teamCell(members, windows, legacy, "2026-12-14", "MATIN");
  assert.equal(cell.yes, 1);
  assert.equal(cell.maybe, 1);
  assert.equal(cell.people.length, 2);
  assert.equal(cell.people.find((person) => person.memberId === "a")?.status, "YES");
  assert.equal(heatLevel(cell.yes, 2, 2), 1);
  assert.equal(heatLevel(2, 2, 2), 3);
  assert.equal(heatLevel(0, 2, 2), 0);
  const evening = teamCell(members, [], [
    { memberId: "a", date: "2026-12-14", slot: "SOIR", status: "NO" },
  ], "2026-12-14", "SOIR");
  assert.equal(evening.no, 1);
  assert.equal(evening.absent, 1);
});

test("Le clavier ouvre, supprime ou déplace, sans autre touche", () => {
  assert.equal(planningKeyCommand("Enter"), "edit");
  assert.equal(planningKeyCommand(" "), "edit");
  assert.equal(planningKeyCommand("Delete"), "delete");
  assert.equal(planningKeyCommand("Backspace"), "delete");
  assert.equal(planningKeyCommand("ArrowLeft"), "nudge");
  assert.equal(planningKeyCommand("ArrowDown"), "nudge");
  assert.equal(planningKeyCommand("Escape"), null);
  assert.equal(planningKeyCommand("a"), null);
});
