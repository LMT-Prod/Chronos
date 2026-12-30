"use client";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/client";
import { toast } from "sonner";
import { ShieldCheck, Clock3, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import type { AuthState } from "@/lib/types";
import { discordAvatarUrl } from "@/lib/discord-avatar";

const unavailable =
  "La connexion est momentanément indisponible. Réessayez dans quelques minutes ou prévenez un admin.";

const oauthErrors: Record<string, string> = {
  configuration: unavailable,
  state: "La demande de connexion a expiré. Réessayez.",
  cancelled: "Vous avez annulé la connexion Discord.",
  discord: "Discord n’a pas pu confirmer la connexion. Réessayez.",
  unavailable,
  database: unavailable,
  discord_unavailable:
    "Discord n’a pas répondu. Réessayez dans quelques instants.",
};

function DiscordMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
      <path d="M19.27 5.33A17.4 17.4 0 0 0 15.88 4l-.2.36a16.1 16.1 0 0 1 3.42 1.4 16.5 16.5 0 0 0-13.2 0A16 16 0 0 1 8.32 4l-.2-.36a17.4 17.4 0 0 0-3.39 1.33C2.1 9.05 1.4 12.66 1.7 16.23a17.6 17.6 0 0 0 5.32 2.69l.66-1.08a11.5 11.5 0 0 1-1.66-.8l.42-.32a12.6 12.6 0 0 0 10.72 0l.42.32c-.53.33-1.08.6-1.66.8l.66 1.08a17.6 17.6 0 0 0 5.32-2.69c.4-4.2-.68-7.78-2.63-10.9ZM8.7 14.1c-.99 0-1.8-.92-1.8-2.04s.79-2.05 1.8-2.05 1.82.93 1.8 2.05c0 1.12-.8 2.04-1.8 2.04Zm6.6 0c-.99 0-1.8-.92-1.8-2.04s.79-2.05 1.8-2.05 1.82.93 1.8 2.05c0 1.12-.79 2.04-1.8 2.04Z" />
    </svg>
  );
}


export function AuthScreen({
  auth,
  error,
  onRefresh,
  onLogout,
}: {
  auth: AuthState | null;
  error: string;
  onRefresh: () => void;
  onLogout: () => void;
}) {
  const [setup, setSetup] = useState(false);
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [oauthMessage, setOauthMessage] = useState<string>();
  const user = auth?.user;
  const pending = user?.status === "PENDING";
  const rejected = user?.status === "REJECTED";
  const disabled = user?.status === "APPROVED" && !user?.active;
  const blocked = rejected || disabled;
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("authError");
    if (!code) return;
    const message =
      oauthErrors[code] ?? "La connexion n’a pas abouti. Réessayez.";
    params.delete("authError");
    const next = params.toString();
    window.history.replaceState(null, "", next ? `/?${next}` : "/");
    const timer = window.setTimeout(() => setOauthMessage(message), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const portrait = user ? discordAvatarUrl(user.discordId, user.avatar) : null;
  if (error)
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-5 p-8">
            <Clock3 className="text-primary" size={30} />
            <h1 className="text-xl font-semibold">Chronos By LMT Media</h1>
            <h2 className="text-lg font-medium">Connexion interrompue</h2>
            <p role="alert" className="text-sm text-muted-foreground">
              {error}
            </p>
            <p className="text-xs text-muted-foreground">
              Votre accès sera vérifié à nouveau lorsque la connexion sera
              rétablie.
            </p>
            <Button className="w-full" onClick={onRefresh}>
              Réessayer
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardContent className="p-7 sm:p-10">
          <div className="mb-8 flex items-center gap-3">
            <Clock3 className="shrink-0 text-primary" size={30} />
            <h1 className="text-2xl font-bold tracking-tight">
              Chronos
              <span className="mt-1 block text-xs font-medium tracking-wide text-muted-foreground">
                By LMT Media · par Zeimacode
              </span>
            </h1>
          </div>
          <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {pending ? (
              <Clock3 aria-hidden="true" />
            ) : blocked ? (
              <AlertCircle aria-hidden="true" />
            ) : (
              <ShieldCheck aria-hidden="true" />
            )}
          </div>
          <h2 className="text-xl font-semibold">
            {pending
              ? "Votre accès est en attente."
              : rejected
                ? "Accès refusé."
                : disabled
                  ? "Compte désactivé."
                  : "Les bonnes voix, au même endroit."}
          </h2>
          <p className="mt-3 text-sm leading-7 text-muted-foreground">
            {pending
              ? `Bonjour ${user.name}. Un admin doit valider votre accès avant que vous puissiez entrer dans Chronos. Cette page se vérifie toute seule.`
              : rejected
                ? "Votre accès a été refusé. Contactez un admin de Chronos si vous pensez qu’il s’agit d’une erreur."
                : disabled
                  ? "Votre compte a été désactivé. Contactez un admin de Chronos pour le réactiver."
                  : "Connectez-vous avec Discord. Lors de votre première visite, un admin devra approuver votre accès à l’équipe."}
          </p>
          {pending && user && (
            <div className="mt-5 flex items-center gap-3 rounded-lg border p-3">
              <span className="relative flex size-10 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold">
                {user.name.slice(0, 1).toUpperCase()}
                {portrait ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-cover bg-center"
                    style={{ backgroundImage: `url(${portrait})` }}
                  />
                ) : null}
              </span>
              <div className="min-w-0 text-xs">
                <p className="truncate font-medium text-foreground">
                  {user.name}
                </p>
                <p className="mt-1 text-muted-foreground">
                  Compte Discord {user.discordId}
                </p>
              </div>
            </div>
          )}
          {pending && (
            <p className="mt-3 text-xs text-muted-foreground">
              La page vérifie votre accès toute seule. Inutile de la recharger.
            </p>
          )}
          {(oauthMessage) && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
            >
              {oauthMessage}
            </p>
          )}
          {auth && !auth.configured && (
            <p className="mt-5 rounded-lg border p-3 text-xs text-muted-foreground">
              {unavailable}
            </p>
          )}
          <div className="mt-7 grid gap-3">
            {pending || blocked ? (
              <>
                <Button onClick={onRefresh}>Vérifier mon accès</Button>
                <Button variant="outline" onClick={onLogout}>
                  Se déconnecter
                </Button>
              </>
            ) : auth?.configured ? (
              <Button asChild>
                <a href="/api/auth/discord">
                  <DiscordMark /> Continuer avec Discord
                </a>
              </Button>
            ) : (
              <Button type="button" disabled>
                <DiscordMark /> Continuer avec Discord
              </Button>
            )}
          </div>
          {pending && auth?.needsAdminSetup && (
            <div className="mt-5 border-t pt-4">
              <button
                type="button"
                className="min-h-11 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                aria-expanded={setup}
                onClick={() => setSetup(!setup)}
              >
                Activer le premier accès admin
              </button>
              {setup && (
                <form
                  className="mt-3 grid gap-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setSaving(true);
                    try {
                      await api("auth/setup-admin", "POST", { token });
                      setToken("");
                      toast.success("Votre accès admin est activé.");
                      onRefresh();
                    } catch (err) {
                      toast.error((err as Error).message);
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <Field label="Code de configuration initial" required>
                    <Input
                      type="password"
                      autoComplete="off"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      required
                      aria-required="true"
                    />
                  </Field>
                  <p className="text-xs text-muted-foreground">
                    Ce code vous a été remis lors de l’installation. Il ne sert
                    qu’une fois, pour désigner la première personne qui
                    administre Chronos.
                  </p>
                  <Button disabled={saving}>Activer mon accès admin</Button>
                </form>
              )}
            </div>
          )}
          <p className="mt-6 text-xs leading-5 text-muted-foreground">
            Votre identité Discord sert à sécuriser l’accès. Aucun token Discord
            n’est conservé dans la base.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
