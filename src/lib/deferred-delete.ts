export const UNDO_DELAY_MS = 5000;

export type DeleteJob = { id: string; path: string };

export type DeleteFailure = { status: number; message: string };

export type Clock = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};

type Waiting = {
  job: DeleteJob;
  remaining: number;
  startedAt: number | null;
  timer: unknown | null;
  token: object;
  paused: boolean;
};

const browserClock: Clock = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function failureOf(error: unknown): DeleteFailure {
  if (error instanceof Error && error.message) {
    const status =
      "status" in error && typeof (error as { status: unknown }).status === "number"
        ? (error as { status: number }).status
        : 0;
    return { status, message: error.message };
  }
  return { status: 0, message: "La suppression n’a pas abouti." };
}

/**
 * File d’attente des suppressions légères.
 * L’élément reste masqué jusqu’à l’envoi. Annuler retire la demande sans appel.
 * À l’expiration, `send` part. Une erreur, y compris un 403, réaffiche l’élément.
 * `takePending` sert au départ de la page : l’appel part tout de suite, sans attendre.
 */
export function createUndoDeletes(options: {
  delayMs?: number;
  clock?: Clock;
  now?: () => number;
  send: (path: string) => Promise<void>;
  onHiddenChange?: (hidden: ReadonlySet<string>) => void;
  onFailure?: (failure: DeleteFailure) => void;
  /** `false` conserve le masquage (rechargement impossible après un envoi réussi). */
  onCommitted?: () => Promise<boolean | void> | boolean | void;
  onExpire?: (job: DeleteJob) => void;
}) {
  const delayMs = options.delayMs ?? UNDO_DELAY_MS;
  const clock = options.clock ?? browserClock;
  const now = options.now ?? Date.now;
  const waiting = new Map<string, Waiting>();
  const hidden = new Set<string>();
  const inflight = new Set<string>();

  function publish() {
    options.onHiddenChange?.(new Set(hidden));
  }

  function hide(id: string) {
    hidden.add(id);
    publish();
  }

  function unhide(id: string) {
    if (!hidden.delete(id)) return;
    publish();
  }

  function clearTimer(entry: Waiting) {
    entry.token = {};
    if (entry.timer != null) {
      clock.clear(entry.timer);
      entry.timer = null;
    }
  }

  function remainingOf(entry: Waiting) {
    if (entry.paused || entry.startedAt == null) return entry.remaining;
    return Math.max(0, entry.remaining - (now() - entry.startedAt));
  }

  function armTimer(entry: Waiting) {
    const token = {};
    entry.token = token;
    entry.paused = false;
    entry.startedAt = now();
    entry.timer = clock.set(() => {
      if (entry.token !== token) return;
      expire(entry.job.id);
    }, entry.remaining);
  }

  function expire(id: string) {
    const entry = waiting.get(id);
    if (!entry) return;
    clearTimer(entry);
    waiting.delete(id);
    options.onExpire?.(entry.job);
    void commit(entry.job);
  }

  async function commit(job: DeleteJob) {
    if (inflight.has(job.id)) return;
    inflight.add(job.id);
    try {
      await options.send(job.path);
      const release = await options.onCommitted?.();
      if (release !== false) unhide(job.id);
    } catch (error) {
      unhide(job.id);
      options.onFailure?.(failureOf(error));
    } finally {
      inflight.delete(job.id);
    }
  }

  return {
    has(id: string) {
      return hidden.has(id);
    },
    arm(job: DeleteJob) {
      const previous = waiting.get(job.id);
      if (previous) clearTimer(previous);
      const entry: Waiting = {
        job,
        remaining: delayMs,
        startedAt: null,
        timer: null,
        token: {},
        paused: false,
      };
      waiting.set(job.id, entry);
      hide(job.id);
      armTimer(entry);
    },
    undo(id: string) {
      const entry = waiting.get(id);
      if (!entry) return false;
      clearTimer(entry);
      waiting.delete(id);
      unhide(id);
      return true;
    },
    /** Retire une demande encore en attente pour l’envoyer tout de suite. */
    take(id: string): DeleteJob | null {
      const entry = waiting.get(id);
      if (!entry) return null;
      clearTimer(entry);
      waiting.delete(id);
      return entry.job;
    },
    /** Demandes encore annulables, à envoyer avant de quitter la page. */
    takePending(): DeleteJob[] {
      const jobs = [...waiting.values()].map((entry) => {
        clearTimer(entry);
        return entry.job;
      });
      waiting.clear();
      return jobs;
    },
    pauseAll() {
      for (const entry of waiting.values()) {
        if (entry.paused) continue;
        entry.remaining = remainingOf(entry);
        entry.paused = true;
        entry.startedAt = null;
        clearTimer(entry);
      }
    },
    resumeAll() {
      for (const entry of waiting.values()) {
        if (!entry.paused) continue;
        armTimer(entry);
      }
    },
    commit,
  };
}

export function hideFromDashboard<
  T extends {
    tasks: { id: string }[];
    timeWindows: { id: string }[];
    commonDocs: { id: string }[];
    emissions: {
      tasks: { id: string }[];
      sequences: { id: string }[];
      docs: { id: string }[];
    }[];
  },
>(state: T, hidden: ReadonlySet<string>): T {
  if (hidden.size === 0) return state;
  const drop = <I extends { id: string }>(items: I[]) =>
    items.filter((item) => !hidden.has(item.id));
  return {
    ...state,
    tasks: drop(state.tasks),
    timeWindows: drop(state.timeWindows),
    commonDocs: drop(state.commonDocs),
    emissions: state.emissions.map((episode) => ({
      ...episode,
      tasks: drop(episode.tasks),
      sequences: drop(episode.sequences),
      docs: drop(episode.docs),
    })),
  };
}
