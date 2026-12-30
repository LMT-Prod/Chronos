import { Prisma } from "@prisma/client";
const temporaryCodes = new Set(["P1001", "P1002", "P1008", "P1017", "P2024"]);
const connectionCodes = new Set([...temporaryCodes, "P1000", "P1003", "P1011"]);
export const DATABASE_UNAVAILABLE =
  "La base de données est momentanément indisponible. Réessayez dans quelques instants.";
export function databaseFailure(
  error: unknown,
): { code: string; retryable: boolean } | null {
  if (!(error instanceof Error)) return null;
  const fields = error as Error & { code?: string; errorCode?: string };
  const code = fields.errorCode || fields.code;
  if (code && connectionCodes.has(code))
    return { code, retryable: temporaryCodes.has(code) };
  if (
    error instanceof Prisma.PrismaClientInitializationError &&
    /maxclients|max.*clients|too many connections|remaining connection/i.test(
      error.message,
    )
  )
    return { code: "CONNECTION_LIMIT", retryable: true };
  if (error instanceof Prisma.PrismaClientInitializationError)
    return { code: code || "INITIALIZATION", retryable: false };
  if (
    error instanceof Prisma.PrismaClientUnknownRequestError &&
    /connection.*(?:closed|terminated)|server.*closed|ECONNRESET/i.test(
      error.message,
    )
  )
    return { code: "CONNECTION_CLOSED", retryable: true };
  return null;
}
export function databaseUnavailableResponse(failure: {
  code: string;
  retryable: boolean;
}) {
  return Response.json(
    {
      error: DATABASE_UNAVAILABLE,
      code: "DATABASE_UNAVAILABLE",
      retryable: failure.retryable,
    },
    {
      status: 503,
      headers: { "Retry-After": "1", "Cache-Control": "no-store" },
    },
  );
}
