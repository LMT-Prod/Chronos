/**
 * Verrou par ressource : un second appel sur la même ressource ne part pas,
 * une autre ressource reste libre.
 */
export function resourceOf(path: string) {
  return path.split("/")[0] || path;
}

export function createActionLock() {
  const held = new Set<string>();
  return {
    tryAcquire(path: string) {
      const key = resourceOf(path);
      if (held.has(key)) return false;
      held.add(key);
      return true;
    },
    release(path: string) {
      held.delete(resourceOf(path));
    },
    isBusy(resource: string) {
      return held.has(resource);
    },
    snapshot() {
      return new Set(held);
    },
  };
}

export type ActionLock = ReturnType<typeof createActionLock>;

export async function runMutation<T>(options: {
  path: string;
  lock: ActionLock;
  send: () => Promise<T>;
}): Promise<{ ok: true; body: T } | { ok: false; duplicate: true }> {
  if (!options.lock.tryAcquire(options.path)) return { ok: false, duplicate: true };
  try {
    return { ok: true, body: await options.send() };
  } finally {
    options.lock.release(options.path);
  }
}
