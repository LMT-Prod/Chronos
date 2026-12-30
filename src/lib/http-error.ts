import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  databaseFailure,
  databaseUnavailableResponse,
} from "./database-errors";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/**
 * 503 seulement pour une base injoignable. Toute autre erreur est une 500
 * (ou le statut explicite d’une HttpError / d’une validation), jamais un 503.
 */
export function publicErrorResponse(error: unknown) {
  const database = databaseFailure(error);
  if (database) {
    console.error("[Database] " + JSON.stringify(database));
    return databaseUnavailableResponse(database);
  }
  if (error instanceof SyntaxError)
    return Response.json({ error: "Corps JSON invalide." }, { status: 400 });
  if (error instanceof HttpError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof z.ZodError)
    return Response.json(
      {
        error:
          "Données invalides : " +
          error.issues
            .map((issue) => issue.path.join(".") + " " + issue.message)
            .join(", "),
      },
      { status: 400 },
    );
  if (error instanceof Prisma.PrismaClientKnownRequestError)
    return Response.json(
      {
        error:
          error.code === "P2025"
            ? "Élément introuvable."
            : "Opération impossible : référence inexistante ou donnée déjà utilisée.",
      },
      { status: error.code === "P2025" ? 404 : 409 },
    );
  console.error(error);
  return Response.json(
    { error: "Erreur interne du serveur." },
    { status: 500 },
  );
}
