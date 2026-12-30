"use client";
import { useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import { fr } from "date-fns/locale";
import { UserCheck, ShieldX, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NativeSelect } from "@/components/ui/native-select";
import { Panel, type Props } from "./shared";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { initials } from "@/lib/dashboard-utils";
import { discordAvatarUrl } from "@/lib/discord-avatar";
import type { AccessState } from "@/lib/types";

type RequestItem = AccessState["requests"][number];

function RequestAvatar({ request }: { request: RequestItem }) {
  const url = discordAvatarUrl(request.discordId, request.avatar);
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-xs font-semibold"
    >
      {initials(request.name)}
      {url ? (
        <span
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${url})` }}
        />
      ) : null}
    </span>
  );
}

function LoadingRows({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  );
}

export function Access({
  state,
  mutate,
  busy: isBusy,
  access,
  accessAt,
  error,
  refresh,
}: Pick<Props, "state" | "mutate" | "busy"> & {
  access: AccessState | null;
  accessAt: number | null;
  error: string;
  refresh: () => Promise<void>;
}) {
  const busy = isBusy("access");
  const now = accessAt ?? 0;
  const [links, setLinks] = useState<Record<string, string>>({});
  const [reject, setReject] = useState<RequestItem | null>(null);
  const seen = new Set<string>();
  const connected =
    access?.sessions.filter((s) => {
      if (seen.has(s.userId)) return false;
      seen.add(s.userId);
      return now - new Date(s.lastSeenAt).getTime() < 5 * 60000;
    }) || [];
  function eventLabel(action: string) {
    if (action === "LOGIN") return "Connexion";
    if (action === "PENDING_LOGIN")
      return "Première connexion / accès en attente";
    if (action === "REJECTED_LOGIN") return "Tentative après refus";
    if (action === "INITIAL_ADMIN") return "Premier admin configuré";
    if (action.startsWith("APPROVED by "))
      return "Accès validé par " + action.slice(12);
    if (action.startsWith("REJECTED by "))
      return "Accès refusé par " + action.slice(12);
    return "Activité de connexion";
  }
  return (
    <>
      <Panel
        title="Demandes d’accès"
        action={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void refresh()}
            aria-label="Actualiser les demandes"
          >
            <RefreshCw size={16} />
          </Button>
        }
      >
        <p className="mb-4 text-xs text-muted-foreground">
          Discord confirme l’identité. Vous décidez qui peut rejoindre le
          studio.
        </p>
        {error && (
          <p role="alert" className="mb-4 text-xs text-destructive">
            {error}
          </p>
        )}
        {!access && !error ? (
          <LoadingRows label="Chargement des demandes…" />
        ) : !access ? null : !access.requests.length ? (
          <EmptyState
            title="Aucune demande en attente"
            description="Les nouvelles arrivées apparaîtront ici."
          />
        ) : (
          <div className="divide-y">
            {access.requests.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <RequestAvatar request={u} />
                  <div className="min-w-0">
                    <strong className="text-sm font-medium">{u.name}</strong>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Discord {u.discordId}
                    </p>
                    <time
                      className="mt-1 block text-xs text-muted-foreground"
                      dateTime={u.createdAt}
                    >
                      {format(new Date(u.createdAt), "d MMM yyyy, HH:mm", {
                        locale: fr,
                      })}
                    </time>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <NativeSelect
                    className="max-w-52"
                    aria-label={"Associer " + u.name + " à un membre"}
                    value={links[u.id] || ""}
                    onChange={(e) =>
                      setLinks({ ...links, [u.id]: e.target.value })
                    }
                  >
                    <option value="">Créer un nouveau membre</option>
                    {state.members
                      .filter(
                        (m) => !m.discordId || m.discordId === u.discordId,
                      )
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </NativeSelect>
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      if (
                        await mutate(
                          "access/" + u.id,
                          "PATCH",
                          {
                            decision: "APPROVED",
                            ...(links[u.id] ? { memberId: links[u.id] } : {}),
                          },
                          "Accès approuvé.",
                        )
                      )
                        await refresh();
                    }}
                  >
                    <UserCheck size={16} /> Approuver
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setReject(u)}
                  >
                    <ShieldX size={16} /> Refuser
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      <div className="grid gap-5 lg:grid-cols-[.7fr_1.3fr]">
        <Panel
          title="Présents sur Chronos"
          action={access ? <Badge>{connected.length}</Badge> : undefined}
        >
          <p className="mb-3 text-xs text-muted-foreground">
            Activité de la session dans les cinq dernières minutes.
          </p>
          {!access && !error ? (
            <LoadingRows label="Chargement des sessions…" />
          ) : !access ? null : connected.length ? (
            <div className="divide-y">
              {connected.map((s) => (
                <div
                  key={s.userId}
                  className="flex items-center gap-2 py-3 text-xs"
                >
                  <span className="size-2 rounded-full bg-success" aria-hidden="true" />
                  {s.user.name}
                  <span className="ml-auto text-muted-foreground">
                    {formatDistanceToNow(new Date(s.lastSeenAt), {
                      locale: fr,
                      addSuffix: true,
                    })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Aucune session récemment active"
              description="L’activité des cinq dernières minutes s’affiche ici."
            />
          )}
        </Panel>
        <Panel title="Historique des connexions">
          <p className="mb-3 text-xs text-muted-foreground">
            Les 100 derniers événements. Horaires de Paris.
          </p>
          {!access && !error ? (
            <LoadingRows label="Chargement de l’historique…" />
          ) : !access ? null : access.events.length ? (
            <div className="max-h-80 divide-y overflow-auto">
              {access.events.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap justify-between gap-2 py-3 text-xs"
                >
                  <span>
                    <strong className="font-medium">{e.user.name}</strong>
                    <small className="mt-1 block text-muted-foreground">
                      {eventLabel(e.action)}
                    </small>
                  </span>
                  <time className="text-muted-foreground" dateTime={e.createdAt}>
                    {new Intl.DateTimeFormat("fr-FR", {
                      dateStyle: "short",
                      timeStyle: "short",
                      timeZone: "Europe/Paris",
                    }).format(new Date(e.createdAt))}
                  </time>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Aucune connexion enregistrée"
              description="Les connexions apparaîtront ici."
            />
          )}
        </Panel>
      </div>
      {reject && (
        <ConfirmDialog
          title={"Refuser l’accès de " + reject.name + " ?"}
          description="Cette personne restera sans accès. Le refus ne se réexamine pas depuis cet écran."
          confirmLabel="Refuser"
          destructive
          onClose={() => setReject(null)}
          onConfirm={async () => {
            const ok = await mutate(
              "access/" + reject.id,
              "PATCH",
              {
                decision: "REJECTED",
              },
              "Accès refusé.",
            );
            if (ok) await refresh();
            return ok;
          }}
        />
      )}
    </>
  );
}
