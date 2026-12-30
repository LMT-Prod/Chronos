export const REFRESH_MS = 60_000;

/**
 * Relance périodique mise en pause tant que l’onglet est masqué.
 * Au retour, un rafraîchissement part tout de suite et le délai repart de zéro.
 * Le premier chargement reste à la charge de l’appelant.
 */
export function createRefreshLoop(options: {
  intervalMs?: number;
  refresh: () => void;
  isHidden: () => boolean;
  onVisibility: (listener: () => void) => () => void;
  setInterval: (fn: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
}) {
  const intervalMs = options.intervalMs ?? REFRESH_MS;
  let handle: unknown = null;
  let stopped = false;

  function stopTimer() {
    if (handle == null) return;
    options.clearInterval(handle);
    handle = null;
  }

  function startTimer() {
    stopTimer();
    if (stopped || options.isHidden()) return;
    handle = options.setInterval(() => {
      if (!options.isHidden()) options.refresh();
    }, intervalMs);
  }

  const unsubscribe = options.onVisibility(() => {
    if (options.isHidden()) {
      stopTimer();
      return;
    }
    options.refresh();
    startTimer();
  });

  startTimer();

  return () => {
    stopped = true;
    stopTimer();
    unsubscribe();
  };
}
