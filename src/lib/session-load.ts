import { isAuthFailure } from "@/lib/client";
import type { AuthState, State } from "@/lib/types";

export type SessionResponse = AuthState & { state: State | null };

const NETWORK_MESSAGE = "Connexion impossible. Vérifiez votre réseau.";

export function interpretSession(payload: SessionResponse): {
  auth: AuthState;
  state: State | null;
} {
  const { state, ...auth } = payload;
  const user = auth.user;
  const approved = user?.status === "APPROVED" && user.active === true;
  return { auth, state: approved ? state : null };
}

/** Un seul appel : l’écran de connexion et les données partent ensemble. */
export async function loadDashboard(
  request: (path: string) => Promise<SessionResponse>,
) {
  return interpretSession(await request("session"));
}

export function applyLoadError(current: State | null, error: unknown) {
  const message =
    error instanceof Error && error.message ? error.message : NETWORK_MESSAGE;
  if (isAuthFailure(error)) return { state: null, error: message, authFailed: true };
  return { state: current, error: message, authFailed: false };
}
