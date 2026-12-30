import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { WEBHOOK_MAX_LENGTH } from "../src/lib/discord-limits";
import {
  DM_MAX_LENGTH,
  availabilityTargets,
  taskTargets,
  publicationReviewTargets,
  publicationDueTargets,
  conductorDmKind,
  conductorNotificationPreview,
  conductorValidatedChannelMessage,
  conductorValidatedDmMessage,
  dmKindList,
  dmLogKindLabels,
  latestSentAt,
  type DmSource,
} from "../src/lib/dm-targets";
import type {
  Availability,
  Member,
  Publication,
  Task,
  TimeWindow,
} from "../src/lib/types";

const members: Member[] = [
  { id: "m1", name: "Alice Admin", role: "ADMIN", active: true, discordId: "111111" } as Member,
  { id: "m2", name: "Bob Membre", role: "MEMBER", active: true, discordId: "222222" } as Member,
  { id: "m3", name: "Chloé SansID", role: "MEMBER", active: true, discordId: null } as Member,
  { id: "m4", name: "David Inactif", role: "MEMBER", active: false, discordId: "444444" } as Member,
];

const emptySource: DmSource = {
  members,
  emissions: [],
  availability: [],
  timeWindows: [],
  tasks: [],
  publications: [],
};

const options = { today: "2026-12-02", appUrl: "https://chronos.lmt.test" };

test("availabilityTargets cible les membres actifs sans dispo ni plage horaire", () => {
  const source: DmSource = {
    ...emptySource,
    emissions: [
      { id: "e1", title: "Coulisses", number: 12, date: "2026-12-10", time: "19:30", status: "PREP" },
      { id: "e2", title: "Passée", number: 11, date: "2026-12-01", time: "19:00", status: "READY" },
      { id: "e3", title: "Idée", number: 13, date: "2026-12-15", time: null, status: "IDEA" },
    ],
    availability: [{ memberId: "m1", date: "2026-12-10", slot: "SOIR", status: "YES" } as Availability],
    timeWindows: [{ memberId: "m2", date: "2026-12-10", startMinute: 1080, endMinute: 1200, status: "YES" } as TimeWindow],
  };
  const targets = availabilityTargets(source, options);
  assert.deepEqual(
    targets.map((t) => t.memberId),
    ["m3"],
  );
  assert.match(targets[0].content, /Petit rappel : pense à renseigner tes disponibilités/);
  assert.match(targets[0].content, /https:\/\/chronos\.lmt\.test/);
  assert.ok(targets[0].content.length <= DM_MAX_LENGTH);
});

test("taskTargets regroupe les tâches ouvertes proches/en retard et borne à 2000 caractères", () => {
  const longTitle = "Tâche ".repeat(90);
  const source: DmSource = {
    ...emptySource,
    tasks: [
      { id: "t1", title: "En retard", assigneeId: "m2", status: "TODO", dueDate: "2026-12-01" } as Task,
      { id: "t2", title: "Trop loin", assigneeId: "m2", status: "TODO", dueDate: "2027-02-01" } as Task,
      { id: "t3", title: "Finie", assigneeId: "m2", status: "DONE", dueDate: "2026-12-03" } as Task,
      { id: "t4", title: longTitle, assigneeId: "m1", status: "DOING", dueDate: null } as Task,
      { id: "t5", title: longTitle, assigneeId: "m1", status: "TODO", dueDate: null } as Task,
      { id: "t6", title: longTitle, assigneeId: "m1", status: "TODO", dueDate: null } as Task,
      { id: "t7", title: longTitle, assigneeId: "m1", status: "TODO", dueDate: null } as Task,
      { id: "t8", title: longTitle, assigneeId: "m1", status: "TODO", dueDate: null } as Task,
    ],
  };
  const targets = taskTargets(source, options);
  const bob = targets.find((t) => t.memberId === "m2");
  const alice = targets.find((t) => t.memberId === "m1");
  assert.ok(bob);
  assert.equal(bob.count, 1);
  assert.match(bob.content, /\(en retard\)/);
  assert.ok(!bob.content.includes("Trop loin"));
  assert.ok(!bob.content.includes("Finie"));
  assert.ok(alice);
  assert.ok(alice.content.length <= DM_MAX_LENGTH);
});

test("publicationReviewTargets ne cible que les admins actifs quand des publications attendent", () => {
  const source: DmSource = {
    ...emptySource,
    publications: [
      { id: "p1", title: "Reel Ep 12", status: "REVIEW", publishDate: "2026-12-05" } as Publication,
      { id: "p2", title: "Brouillon", status: "DRAFT", publishDate: "2026-12-05" } as Publication,
    ],
  };
  const targets = publicationReviewTargets(source, options);
  assert.deepEqual(
    targets.map((t) => t.memberId),
    ["m1"],
  );
  assert.equal(targets[0].count, 1);
  assert.match(targets[0].content, /Reel Ep 12/);
});

test("publicationDueTargets cible le responsable sous 7 jours uniquement pour VALIDATED/SCHEDULED", () => {
  const source: DmSource = {
    ...emptySource,
    publications: [
      { id: "p1", title: "Bientôt", status: "SCHEDULED", ownerId: "m2", publishDate: "2026-12-06", publishTime: "18:00" } as Publication,
      { id: "p2", title: "Trop loin", status: "SCHEDULED", ownerId: "m2", publishDate: "2026-12-20", publishTime: null } as Publication,
      { id: "p3", title: "Déjà publiée", status: "PUBLISHED", ownerId: "m2", publishDate: "2026-12-04", publishTime: null } as Publication,
      { id: "p4", title: "Membre inactif", status: "VALIDATED", ownerId: "m4", publishDate: "2026-12-04", publishTime: null } as Publication,
    ],
  };
  const targets = publicationDueTargets(source, options);
  assert.deepEqual(
    targets.map((t) => t.memberId),
    ["m2"],
  );
  assert.equal(targets[0].count, 1);
  assert.match(targets[0].content, /Bientôt/);
});

test("la validation du fil conducteur ne remplace pas le dernier rappel de disponibilités", () => {
  assert.equal(conductorDmKind, "CONDUCTOR_VALIDATED");
  assert.equal(dmLogKindLabels[conductorDmKind], "Fil conducteur validé");
  assert.equal(
    (dmKindList as readonly string[]).includes(conductorDmKind),
    false,
  );
  const logs = [
    {
      memberId: "m2",
      kind: "AVAILABILITY",
      createdAt: new Date("2026-12-01T08:00:00.000Z"),
    },
    {
      memberId: "m2",
      kind: conductorDmKind,
      createdAt: new Date("2026-12-09T12:00:00.000Z"),
    },
    {
      memberId: "m2",
      kind: "AVAILABILITY",
      createdAt: new Date("2026-11-20T08:00:00.000Z"),
    },
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const last = latestSentAt(logs);
  assert.equal(
    last.get("m2|AVAILABILITY")?.toISOString(),
    "2026-12-01T08:00:00.000Z",
  );
  assert.equal(
    last.get("m2|" + conductorDmKind)?.toISOString(),
    "2026-12-09T12:00:00.000Z",
  );
  const sql = readFileSync(
    "prisma/migrations/20261209130000_dm_conductor_validated_kind/migration.sql",
    "utf8",
  );
  assert.match(sql, /CONDUCTOR_VALIDATED/);
  assert.match(sql, /'AVAILABILITY'/);
  assert.match(sql, /DmLog_valid_kind/);
});
test("conductorValidated messages annoncent le fil conducteur et rappellent les dispos", () => {
  const emission = {
    title: "Les coulisses",
    number: 12,
    date: "2026-12-10",
    time: "19:30",
  };
  const channel = conductorValidatedChannelMessage(emission, options.appUrl);
  const dm = conductorValidatedDmMessage(emission, options.appUrl);
  assert.match(channel, /fil conducteur/i);
  assert.match(channel, /Ép\. 12 · Les coulisses/);
  assert.match(channel, /19:30/);
  assert.ok(channel.length <= WEBHOOK_MAX_LENGTH);
  assert.match(dm, /disponibilités/);
  assert.match(dm, /bientôt enregistrer/);
  assert.match(dm, /https:\/\/chronos\.lmt\.test/);
  assert.ok(dm.length <= DM_MAX_LENGTH);
  const preview = conductorNotificationPreview(emission);
  assert.equal(preview.channel, channel.replace(options.appUrl, "").trimEnd());
  assert.equal(preview.dm, dm.replace(options.appUrl, "").trimEnd());
  assert.match(preview.channel, /renseigner vos disponibilités/);
  assert.match(preview.dm, /mettre tes disponibilités/);
  assert.equal(preview.channel.includes(options.appUrl), false);
});
