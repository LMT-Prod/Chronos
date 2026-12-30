import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
try {
  const tables =
    await db.$queryRaw`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'studio' AND tablename <> '_prisma_migrations' ORDER BY tablename`;
  console.log(
    JSON.stringify({
      tables,
      temporaryUsers: await db.user.count({
        where: { name: { startsWith: "QA " } },
      }),
    }),
  );
} catch (e) {
  console.error(
    "Connexion PostgreSQL impossible :",
    e.errorCode || e.code || e.name,
  );
  const text = String(e.message || "");
  const reasons = [
    [
      /maxclients|max.*clients|too many connections|remaining connection/i,
      "Limite de connexions PostgreSQL ou du pooler atteinte",
    ],
    [
      /authentication failed|password authentication|P1000/i,
      "Authentification PostgreSQL refusée",
    ],
    [/Can.t reach database|P1001/i, "Hôte PostgreSQL injoignable"],
    [/timed out|timeout/i, "Délai de connexion dépassé"],
    [/Environment variable not found/i, "Variable d’environnement manquante"],
    [/query engine|Query Engine/i, "Moteur Prisma indisponible"],
    [
      /Tenant or user not found/i,
      "Projet ou utilisateur du pooler introuvable",
    ],
    [/paused/i, "Projet indiqué comme suspendu"],
  ];
  for (const [pattern, label] of reasons)
    if (pattern.test(text)) console.error(label);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
