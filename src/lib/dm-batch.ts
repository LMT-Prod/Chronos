// Envois de DM en lots, sans file d'attente externe.
//
// Un envoi ouvre un canal privé puis poste le message : deux requêtes Discord.
// Les ouvertures de DM sont un plafond à part, bien en dessous du plafond
// global (~50 req/s). Des lots de 2, séparés d'une seconde, restent prudents.
//
// Cinquante envois séquentiels avec une pause dépassent facilement le temps
// d'une fonction Vercel, et un timeout répond 504 sans dire qui a reçu le
// message. On tente donc au plus DM_ATTEMPT_CAP destinataires, on s'arrête
// au budget (sous maxDuration) et on renvoie le reste en NOT_SENT.

export const DM_PAYLOAD_MAX = 50;
export const DM_ATTEMPT_CAP = 20;
export const DM_BATCH_SIZE = 2;
export const DM_BATCH_PAUSE_MS = 1000;
export const DM_TIME_BUDGET_MS = 30_000;
/** Doit rester égal à `export const maxDuration` des routes DM. */
export const DM_ROUTE_MAX_DURATION = 60;

export type DmQueueItem = {
  memberId: string;
  name: string;
  discordId: string | null;
  content: string;
};

export type DmDeliveryStatus = "SENT" | "FAILED" | "SKIPPED" | "NOT_SENT";

export type DmDeliveryResult = {
  memberId: string;
  name: string;
  status: DmDeliveryStatus;
  detail: string | null;
};

export type DmIncompleteReason = "cap" | "budget" | "rate_limit";

export type DmDeliveryReport = {
  sent: number;
  failed: number;
  skipped: number;
  notSent: number;
  incomplete: boolean;
  incompleteReason: DmIncompleteReason | null;
  retryMemberIds: string[];
  results: DmDeliveryResult[];
};

const REASON_RANK: Record<DmIncompleteReason, number> = {
  cap: 1,
  budget: 2,
  rate_limit: 3,
};

export function dmCapDetail(cap = DM_ATTEMPT_CAP) {
  return `Reporté : ${cap} envois maximum par requête. Relancez pour le reste.`;
}

export const DM_BUDGET_DETAIL =
  "Non envoyé : temps imparti dépassé. Relancez pour le reste.";

export const DM_RATE_LIMIT_DETAIL =
  "Non envoyé : Discord limite le débit. Réessayez dans un instant.";

export function isDiscordRateLimit(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "RATE_LIMIT"
  );
}

function errorMessage(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return "Envoi impossible.";
}

type DeliverOptions = {
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  cap?: number;
  batchSize?: number;
  pauseMs?: number;
  budgetMs?: number;
  onResult?: (result: DmDeliveryResult) => Promise<void> | void;
};

export async function deliverDmBatch(
  items: DmQueueItem[],
  send: (discordId: string, content: string) => Promise<void>,
  options: DeliverOptions = {},
): Promise<DmDeliveryReport> {
  const now = options.now ?? Date.now;
  const sleep =
    options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const cap = options.cap ?? DM_ATTEMPT_CAP;
  const batchSize = options.batchSize ?? DM_BATCH_SIZE;
  const pauseMs = options.pauseMs ?? DM_BATCH_PAUSE_MS;
  const budgetMs = options.budgetMs ?? DM_TIME_BUDGET_MS;
  const onResult = options.onResult;
  const started = now();

  const results = new Array<DmDeliveryResult>(items.length);
  let sendSlots = cap;
  let incompleteReason: DmIncompleteReason | null = null;

  const note = (reason: DmIncompleteReason) => {
    if (
      !incompleteReason ||
      REASON_RANK[reason] >= REASON_RANK[incompleteReason]
    )
      incompleteReason = reason;
  };

  const record = async (index: number, result: DmDeliveryResult) => {
    results[index] = result;
    await onResult?.(result);
  };

  type Job = { index: number; item: DmQueueItem };
  const jobs: Job[] = [];

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    if (!item.discordId) {
      await record(index, {
        memberId: item.memberId,
        name: item.name,
        status: "SKIPPED",
        detail: "ID Discord non renseigné",
      });
      continue;
    }
    if (sendSlots <= 0) {
      note("cap");
      await record(index, {
        memberId: item.memberId,
        name: item.name,
        status: "NOT_SENT",
        detail: dmCapDetail(cap),
      });
      continue;
    }
    sendSlots--;
    jobs.push({ index, item });
  }

  const deferRest = async (from: number, detail: string, reason: DmIncompleteReason) => {
    note(reason);
    for (const job of jobs.slice(from)) {
      await record(job.index, {
        memberId: job.item.memberId,
        name: job.item.name,
        status: "NOT_SENT",
        detail,
      });
    }
  };

  for (let offset = 0; offset < jobs.length; offset += batchSize) {
    if (now() - started >= budgetMs) {
      await deferRest(offset, DM_BUDGET_DETAIL, "budget");
      break;
    }
    const batch = jobs.slice(offset, offset + batchSize);
    let hitRateLimit = false;
    await Promise.all(
      batch.map(async (job) => {
        const discordId = job.item.discordId;
        if (!discordId) return;
        try {
          await send(discordId, job.item.content);
          await record(job.index, {
            memberId: job.item.memberId,
            name: job.item.name,
            status: "SENT",
            detail: null,
          });
        } catch (error) {
          if (isDiscordRateLimit(error)) hitRateLimit = true;
          await record(job.index, {
            memberId: job.item.memberId,
            name: job.item.name,
            status: "FAILED",
            detail: errorMessage(error),
          });
        }
      }),
    );
    if (hitRateLimit) {
      note("rate_limit");
      await deferRest(offset + batchSize, DM_RATE_LIMIT_DETAIL, "rate_limit");
      break;
    }
    if (offset + batchSize < jobs.length) await sleep(pauseMs);
  }

  const list = results.filter((result): result is DmDeliveryResult => !!result);
  const count = (status: DmDeliveryStatus) =>
    list.filter((result) => result.status === status).length;
  const retryMemberIds = list
    .filter((result) => result.status === "NOT_SENT")
    .map((result) => result.memberId);
  return {
    sent: count("SENT"),
    failed: count("FAILED"),
    skipped: count("SKIPPED"),
    notSent: count("NOT_SENT"),
    incomplete: incompleteReason !== null,
    incompleteReason,
    retryMemberIds,
    results: list,
  };
}
