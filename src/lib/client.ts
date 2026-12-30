export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function isAuthFailure(error: unknown) {
  return (
    error instanceof ApiError && (error.status === 401 || error.status === 403)
  );
}

const NETWORK_MESSAGE = "Connexion impossible. Vérifiez votre réseau.";

export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  // Une lecture peut être rejouée. Une écriture n'est jamais répétée automatiquement.
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await fetch("/api/" + path, {
        method,
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        ...(data === undefined ? {} : { body: JSON.stringify(data) }),
      });
    } catch {
      throw new ApiError(NETWORK_MESSAGE, 0);
    }
    let json: { error?: string; code?: string; retryable?: boolean };
    try {
      json = await res.json();
    } catch {
      throw new ApiError(
        "Le serveur est temporairement indisponible. Réessayez dans quelques instants.",
        res.status,
      );
    }
    if (
      method === "GET" &&
      attempt === 0 &&
      res.status === 503 &&
      json.code === "DATABASE_UNAVAILABLE" &&
      json.retryable === true
    ) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      continue;
    }
    if (!res.ok)
      throw new ApiError(json.error || "Une erreur est survenue.", res.status);
    return json as T;
  }
  throw new ApiError("La connexion n’a pas pu être rétablie. Réessayez.", 503);
}
