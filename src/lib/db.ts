import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
const globalDb = globalThis as unknown as {
  prisma?: PrismaClient;
  studioDb?: { fingerprint: string; client: PrismaClient };
};
// Le serveur Next de développement survit aux changements de schéma et de .env.
// Ne jamais réutiliser le client SQLite / l'ancien modèle après une migration.
const fingerprint = createHash("sha256")
  .update(process.env.DATABASE_URL || "")
  .digest("hex");
const cached = globalDb.studioDb;
const compatible =
  cached?.fingerprint === fingerprint &&
  cached.client.user &&
  cached.client.timeWindow &&
  cached.client.dmLog &&
  cached.client.publication;
export const db = compatible ? cached.client : new PrismaClient();
if (process.env.NODE_ENV !== "production") {
  if (!cached && globalDb.prisma && !globalDb.prisma.user)
    console.warn(
      "[Prisma] Ancien client en mémoire sans modèle User : remplacement par le client PostgreSQL.",
    );
  globalDb.studioDb = { fingerprint, client: db };
}

if (!db.user || !db.session)
  console.error(
    "[Prisma] Le module généré chargé par ce processus est périmé : redémarrage nécessaire.",
  );
