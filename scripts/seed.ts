import { PrismaClient } from "@prisma/client";
import { addDays, format, startOfWeek } from "date-fns";
const db = new PrismaClient();
const date = (n: number) => format(addDays(new Date(), n), "yyyy-MM-dd");
async function main() {
  if (await db.member.count()) {
    console.log("La base contient déjà des données ; aucune modification.");
    return;
  }
  await db.$transaction(
    async (tx) => {
      const members = await Promise.all(
        [
          ["Léo", "ADMIN", "#f43f5e"],
          ["Karim", "ADMIN", "#f97316"],
          ["Emma", "MEMBER", "#a78bfa"],
          ["Jade", "MEMBER", "#2dd4bf"],
          ["Noah", "MEMBER", "#facc15"],
          ["Lou", "MEMBER", "#f472b6"],
        ].map(([name, role, color]) =>
          tx.member.create({ data: { name, role, color } }),
        ),
      );
      const e11 = await tx.emission.create({
        data: {
          number: 11,
          title: "Rencontre avec un invité surprise",
          status: "RECORDED",
          date: date(-7),
          time: "19:00",
          description:
            "Une rencontre spontanée, des histoires inattendues et un invité qui nous a surpris.",
        },
      });
      const e12 = await tx.emission.create({
        data: {
          number: 12,
          title: "Les coulisses du studio",
          status: "PREP",
          date: date(4),
          time: "19:30",
          description:
            "On ouvre les portes du studio. Le matériel, les rituels et les petites histoires derrière chaque épisode.",
          sequences: {
            create: [
              ["Cold open", 2],
              ["Intro & actus", 8],
              ["Visite guidée", 20],
              ["Anecdotes", 15],
              ["Annonces & outro", 5],
            ].map(([title, duration], order) => ({
              title: String(title),
              duration: Number(duration),
              order,
            })),
          },
        },
      });
      const e13 = await tx.emission.create({
        data: {
          number: 13,
          title: "Le débat du mois",
          status: "IDEA",
          date: date(18),
          time: "19:30",
          description:
            "Des points de vue, des questions et une discussion qui fait avancer les idées.",
        },
      });
      const titles = [
        "Monter l’épisode",
        "Écrire le post de sortie",
        "Liste des questions invités",
        "Préparer le matos",
        "Contacter l’invité",
        "Post Instagram",
        "Trouver 3 sujets de débat",
        "Newsletter",
        "Ranger le Drive",
      ];
      for (let i = 0; i < 9; i++)
        await tx.task.create({
          data: {
            title: titles[i],
            emissionId:
              i === 8 ? null : i < 2 ? e11.id : i === 6 ? e13.id : e12.id,
            assigneeId: i === 8 ? null : members[i % 6].id,
            category: i % 3 === 0 ? "PRODUCE" : i % 3 === 1 ? "WRITE" : "PREP",
            status: i === 4 ? "DONE" : i % 3 === 0 ? "DOING" : "TODO",
            dueDate: date(i - 2),
          },
        });
      await tx.doc.createMany({
        data: [
          {
            title: "Brief invité ép. 12",
            url: "https://docs.google.com/",
            type: "BRIEF",
            emissionId: e12.id,
          },
          {
            title: "Trame fil conducteur (modèle)",
            url: "https://docs.google.com/",
            type: "DOC",
          },
          {
            title: "Drive — pack logos & bannières",
            url: "https://drive.google.com/",
            type: "ASSET",
          },
          {
            title: "Chaîne YouTube du podcast",
            url: "https://www.youtube.com/",
            type: "LINK",
          },
        ],
      });
      const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
      const availability = [];
      const windows = [];
      for (let d = 0; d < 14; d++)
        for (let m = 0; m < 6; m++)
          for (const [s, slot] of ["MATIN", "APRES_MIDI", "SOIR"].entries()) {
            const n = (d + m + s) % 7;
            const cell = {
              memberId: members[m].id,
              date: format(addDays(monday, d), "yyyy-MM-dd"),
              slot,
              status:
                slot === "SOIR"
                  ? m < 4
                    ? "YES"
                    : n < 4
                      ? "MAYBE"
                      : "NO"
                  : n < 2
                    ? "YES"
                    : n < 4
                      ? "MAYBE"
                      : "NO",
            };
            availability.push(cell);
            const [startMinute, endMinute] =
              slot === "MATIN"
                ? [540, 720]
                : slot === "APRES_MIDI"
                  ? [840, 1020]
                  : [1080, 1320];
            windows.push({
              memberId: cell.memberId,
              date: cell.date,
              status: cell.status,
              startMinute,
              endMinute,
            });
          }
      await tx.availability.createMany({ data: availability });
      await tx.timeWindow.createMany({ data: windows });
      await tx.setting.createMany({
        data: [
          { key: "discord_webhook_url", value: "" },
          { key: "discord_channel_name", value: "" },
        ],
      });
      await tx.publication.create({
        data: {
          title: "Teaser vidéo — Les coulisses du studio",
          content:
            "On ouvre les portes du studio cette semaine ! Découvrez l'envers du décor dans l'épisode 12.",
          network: "INSTAGRAM",
          publishDate: date(3),
          publishTime: "18:00",
          status: "REVIEW",
          ownerId: members[2].id,
          emissionId: e12.id,
          media: {
            create: [
              {
                kind: "VIDEO",
                label: "Montage vertical v2",
                url: "https://drive.google.com/",
                order: 0,
              },
              {
                kind: "THUMBNAIL",
                label: "Miniature Instagram",
                url: "https://drive.google.com/",
                order: 1,
              },
            ],
          },
          comments: {
            create: [
              {
                authorId: members[2].id,
                authorName: members[2].name,
                content: "Prêt pour relecture et validation avant programmation.",
              },
            ],
          },
        },
      });
      await tx.publication.create({
        data: {
          title: "Annonce sortie Ép. 11 — Invité surprise",
          content:
            "L'épisode 11 est en ligne ! Lien d'écoute en bio et sur YouTube.",
          network: "YOUTUBE",
          publishDate: date(1),
          publishTime: "12:00",
          status: "SCHEDULED",
          ownerId: members[0].id,
          emissionId: e11.id,
          validatedBy: members[0].name,
          validatedAt: new Date(),
        },
      });
      await tx.publication.create({
        data: {
          title: "Thread coulisses — Préparation du débat du mois",
          content: "Idées de questions à poser à la communauté avant le tournage.",
          network: "X",
          publishDate: date(10),
          publishTime: "17:30",
          status: "DRAFT",
          ownerId: members[3].id,
          emissionId: e13.id,
        },
      });
    },
    { maxWait: 10000, timeout: 60000 },
  );
  console.log(
    "Studio initialisé : 6 membres, 3 émissions, 9 tâches, 3 publications.",
  );
}
main().finally(() => db.$disconnect());
