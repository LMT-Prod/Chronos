/** Au-delà, on n’attend pas dans la fonction : le lot s’arrête et le client relance. */
export const DISCORD_RATE_LIMIT_RETRY_MAX_MS = 2000;

export type DiscordRetryPlan =
  | { action: "retry"; waitMs: number }
  | { action: "fail"; global: boolean; message: string }
  | { action: "none" };

export function readRetryAfterMs(body: string, header: string | null) {
  let seconds: number | undefined;
  let globalLimit = false;
  if (header != null && header.trim() !== "") {
    const parsed = Number(header);
    if (Number.isFinite(parsed) && parsed >= 0) seconds = parsed;
  }
  if (body) {
    try {
      const json = JSON.parse(body) as {
        retry_after?: unknown;
        global?: unknown;
      };
      if (
        typeof json.retry_after === "number" &&
        Number.isFinite(json.retry_after) &&
        json.retry_after >= 0
      )
        seconds = json.retry_after;
      if (json.global === true) globalLimit = true;
    } catch {
      // Corps non JSON : on s’en tient à l’en-tête Retry-After.
    }
  }
  return { waitMs: Math.ceil((seconds ?? 1) * 1000), global: globalLimit };
}

// Un 429 court et local est réessayé une fois. Un plafond global, ou une
// attente trop longue pour une fonction serverless, est un échec explicite.
export function discordRetryPlan(input: {
  status: number;
  body: string;
  retryAfterHeader: string | null;
  alreadyRetried: boolean;
}): DiscordRetryPlan {
  if (input.status !== 429) return { action: "none" };
  const limit = readRetryAfterMs(input.body, input.retryAfterHeader);
  const message = limit.global
    ? "Discord limite le débit global. Réessayez dans un instant."
    : "Discord limite le débit. Réessayez dans un instant.";
  if (
    limit.global ||
    input.alreadyRetried ||
    limit.waitMs > DISCORD_RATE_LIMIT_RETRY_MAX_MS
  )
    return { action: "fail", global: limit.global, message };
  return { action: "retry", waitMs: limit.waitMs };
}
