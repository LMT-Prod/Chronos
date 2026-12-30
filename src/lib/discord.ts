import { discordRetryPlan } from "./discord-rate";
import {
  DISCORD_BOT_SETUP,
  DISCORD_MESSAGE_LIMIT,
  limitMessage,
  WEBHOOK_MAX_LENGTH,
} from "./discord-limits";
import { fail } from "./server";

function acceptMessage(content: string, limit: number): string {
  try {
    return limitMessage(content, limit);
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : "Message refusé.",
      400,
    );
  }
}

const API = "https://discord.com/api/v10";
export const WEBHOOK_RE =
  /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/[0-9]+\/[A-Za-z0-9_-]+$/;
// Erreurs de DM classees pour l'interface et le journal (DmLog.detail).
export class DmError extends Error {
  constructor(
    public code:
      | "UNREACHABLE"
      | "UNKNOWN_USER"
      | "FORBIDDEN"
      | "DISCORD"
      | "RATE_LIMIT",
    message: string,
    public global = false,
  ) {
    super(message);
  }
}
export const botConfigured = () => !!process.env.DISCORD_BOT_TOKEN;
function botToken() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) fail(DISCORD_BOT_SETUP);
  return token;
}
type DiscordCall = {
  ok: boolean;
  status: number;
  text: string;
  retryAfterHeader: string | null;
};

async function postDiscord(
  path: string,
  body: object,
  token: string,
): Promise<DiscordCall> {
  try {
    const r = await fetch(API + path, {
      method: "POST",
      headers: {
        Authorization: "Bot " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    return {
      ok: r.ok,
      status: r.status,
      text: await r.text(),
      retryAfterHeader: r.headers.get("retry-after"),
    };
  } catch {
    return { ok: false, status: 0, text: "", retryAfterHeader: null };
  }
}
async function call(path: string, body: object, token: string) {
  let res = await postDiscord(path, body, token);
  const plan = discordRetryPlan({
    status: res.status,
    body: res.text,
    retryAfterHeader: res.retryAfterHeader,
    alreadyRetried: false,
  });
  if (plan.action === "retry") {
    await new Promise((resolve) => setTimeout(resolve, plan.waitMs));
    res = await postDiscord(path, body, token);
  }
  return res;
}
function raise(res: DiscordCall, opening: boolean): never {
  if (res.status === 0) throw new DmError("UNREACHABLE", "Discord est injoignable.");
  if (res.status === 404)
    throw new DmError("UNKNOWN_USER", "Utilisateur Discord introuvable.");
  if (res.status === 403)
    throw new DmError(
      "FORBIDDEN",
      opening
        ? "Le bot ne peut pas écrire à ce membre (DM fermés ou serveur non partagé)."
        : "Discord a refusé le message.",
    );
  if (res.status === 429) {
    const plan = discordRetryPlan({
      status: res.status,
      body: res.text,
      retryAfterHeader: res.retryAfterHeader,
      alreadyRetried: true,
    });
    throw new DmError(
      "RATE_LIMIT",
      plan.action === "fail"
        ? plan.message
        : "Discord limite le débit. Réessayez dans un instant.",
      plan.action === "fail" && plan.global,
    );
  }
  throw new DmError(
    "DISCORD",
    `Discord (${res.status}) : ${res.text.slice(0, 300)}`,
  );
}
// Ouvre un canal prive puis y poste le message. Le bot doit partager un
// serveur avec le destinataire.
export async function sendDm(recipientId: string, content: string) {
  const token = botToken();
  const opened = await call("/users/@me/channels", { recipient_id: recipientId }, token);
  if (!opened.ok) raise(opened, true);
  let channelId: string;
  try {
    channelId = JSON.parse(opened.text).id;
  } catch {
    throw new DmError("DISCORD", "Réponse Discord inattendue.");
  }
  const sent = await call(
    "/channels/" + encodeURIComponent(channelId) + "/messages",
    {
      content: acceptMessage(content, DISCORD_MESSAGE_LIMIT),
      allowed_mentions: { parse: [] },
    },
    token,
  );
  if (!sent.ok) raise(sent, false);
  return channelId;
}
export async function sendWebhook(url: string, content: string) {
  const safe = acceptMessage(content, WEBHOOK_MAX_LENGTH);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: safe,
        allowed_mentions: { parse: ["users"] },
      }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new DmError(
      "UNREACHABLE",
      "Discord est injoignable. Réessayez plus tard.",
    );
  }
  const text = await response.text();
  if (response.status === 429)
    throw new DmError(
      "RATE_LIMIT",
      "Discord limite le débit. Réessayez dans un instant.",
    );
  if (!response.ok)
    throw new DmError(
      "DISCORD",
      `Discord (${response.status}) : ${text.slice(0, 300)}`,
    );
}
