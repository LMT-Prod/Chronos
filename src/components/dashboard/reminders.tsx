"use client";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useEffect, useRef, useState } from "react";
import {
  Send,
  Copy,
  WandSparkles,
  Hash,
  Info,
  Bot,
  RefreshCw,
  MessageSquare,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/client";
import { reminder, initials, syncReminderDraft } from "@/lib/dashboard-utils";
import { memberTint } from "@/lib/member-color";
import { DISCORD_BOT_SETUP, WEBHOOK_MAX_LENGTH } from "@/lib/discord-limits";
import { DM_MAX_LENGTH } from "@/lib/dm-targets";
import {
  DM_ATTEMPT_CAP,
  type DmDeliveryReport,
  type DmDeliveryResult,
} from "@/lib/dm-batch";
import { cn } from "@/lib/utils";
import { Panel, type Props } from "./shared";
import { PageHeader } from "@/components/ui/page-header";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { State } from "@/lib/types";
export function Reminders({ state, currentId, mutate, busy: isBusy }: Props) {
  const busy = isBusy("settings");
  const [source, setSource] = useState("");
  const initialDraft = reminder(state.tasks, state.members);
  const [content, setContent] = useState(initialDraft);
  const generated = useRef(initialDraft);
  const contentRef = useRef(initialDraft);
  const sendLock = useRef(false);
  const [pendingDraft, setPendingDraft] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [webhook, setWebhook] = useState(
    state.settings.discord_webhook_url || "",
  );
  const [channel, setChannel] = useState(
    state.settings.discord_channel_name || "",
  );
  const admin = state.members.find((m) => m.id === currentId)?.role === "ADMIN";
  const channelMessage = content.trim();
  const channelTooLong = channelMessage.length > WEBHOOK_MAX_LENGTH;
  function nextReminder() {
    return reminder(
      state.tasks.filter((task) => !source || task.emissionId === source),
      state.members,
    );
  }
  function applyDraft(value: string) {
    contentRef.current = value;
    generated.current = value;
    setContent(value);
  }
  useEffect(() => {
    const next = reminder(
      state.tasks.filter((task) => !source || task.emissionId === source),
      state.members,
    );
    const synced = syncReminderDraft(
      contentRef.current,
      generated.current,
      next,
    );
    if (!synced.replaced) return;
    if (
      synced.content === contentRef.current &&
      synced.lastGenerated === generated.current
    )
      return;
    contentRef.current = synced.content;
    generated.current = synced.lastGenerated;
    setContent(synced.content);
  }, [state.tasks, state.members, source]);
  async function send(message: string) {
    if (!admin || sendLock.current || !message.trim() || message.trim().length > WEBHOOK_MAX_LENGTH)
      return;
    sendLock.current = true;
    setSending(true);
    try {
      await api("discord/send", "POST", { content: message });
      toast.success("Message envoyé sur Discord.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Un petit rappel, et ça repart."
        description="Les tâches en attente, regroupées par personne. À relire avant envoi."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[.85fr_1.15fr]">
        <Panel title="Le salon Discord" action={<Hash size={19} />}>
          <div className="mb-5 flex items-start gap-3 rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground [&>svg]:shrink-0">
            <Info size={20} />
            <p>
              Les rappels de l’équipe sont publiés dans le salon. Les messages
              privés partent depuis Chronos, une fois le bot Discord activé.
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await mutate(
                "settings",
                "POST",
                {
                  discord_webhook_url: webhook,
                  discord_channel_name: channel,
                },
                "Réglages enregistrés.",
              );
            }}
          >
            <label className="my-4 grid gap-2 text-xs text-muted-foreground">
              URL du webhook
              <Input
                type="password"
                autoComplete="off"
                placeholder="https://discord.com/api/webhooks/…"
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
                disabled={!admin}
              />
            </label>
            <label className="my-4 grid gap-2 text-xs text-muted-foreground">
              Nom du salon
              <Input
                placeholder="préparation-podcast"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                disabled={!admin}
              />
            </label>
            {admin ? (
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button disabled={busy}>Enregistrer</Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    sending || busy || !state.settings.discord_webhook_url
                  }
                  onClick={() =>
                    send("🎙️ Chronos By LMT Media est connecté. Le son passe !")
                  }
                >
                  Tester le webhook enregistré
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Seuls les admins peuvent modifier la configuration.
              </p>
            )}
          </form>
        </Panel>
        <Panel title="Composer le rappel">
          <label className="my-4 grid gap-2 text-xs text-muted-foreground">
            Source des tâches
            <NativeSelect
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="">Toutes les émissions et tâches communes</option>
              {state.emissions.map((e) => (
                <option key={e.id} value={e.id}>
                  Ép. {e.number ?? "—"} · {e.title}
                </option>
              ))}
            </NativeSelect>
          </label>
          <Button
            variant="outline"
            onClick={() => {
              const next = nextReminder();
              if (content !== generated.current) {
                setPendingDraft(next);
                return;
              }
              applyDraft(next);
            }}
          >
            <WandSparkles size={16} /> Générer le message
          </Button>
          <label className="my-4 grid gap-2 text-xs text-muted-foreground">
            Aperçu modifiable
            <Textarea
              rows={15}
              value={content}
              onChange={(e) => {
                contentRef.current = e.target.value;
                setContent(e.target.value);
              }}
            />
          </label>
          <p
            role={channelTooLong ? "alert" : undefined}
            className={
              channelTooLong
                ? "text-xs text-destructive"
                : "text-xs text-muted-foreground"
            }
          >
            {channelMessage.length} / {WEBHOOK_MAX_LENGTH} caractères.
            {channelTooLong
              ? " Raccourcissez le message : l’envoi est refusé au-delà de cette limite."
              : " Au-delà, l’envoi est refusé."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(content);
                  toast.success("Message copié.");
                } catch {
                  toast.error(
                    "Copie impossible. Sélectionnez le texte dans l’aperçu.",
                  );
                }
              }}
            >
              <Copy size={16} /> Copier
            </Button>
            {admin ? (
              <Button
                disabled={sending || !channelMessage || channelTooLong}
                onClick={() => send(content)}
              >
                <Send size={16} />
                {sending ? "Envoi…" : "Envoyer sur Discord"}
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Seuls les admins peuvent publier dans le salon Discord.
              </p>
            )}
          </div>
        </Panel>
      </div>
      {admin && <DmPanel state={state} />}
      {pendingDraft !== null && (
        <ConfirmDialog
          title="Remplacer le brouillon ?"
          description="Le texte modifié dans l’aperçu sera perdu."
          confirmLabel="Remplacer"
          onClose={() => setPendingDraft(null)}
          onConfirm={() => {
            applyDraft(pendingDraft);
            return true;
          }}
        />
      )}
    </>
  );
}
type DmTargets = {
  configured: boolean;
  kinds: Record<string, string>;
  targets: {
    memberId: string;
    name: string;
    color: string;
    hasDiscordId: boolean;
    kind: string;
    label: string;
    count: number;
    lastSentAt: string | null;
  }[];
};
function blankReport(): DmDeliveryReport {
  return {
    sent: 0,
    failed: 0,
    skipped: 0,
    notSent: 0,
    incomplete: false,
    incompleteReason: null,
    retryMemberIds: [],
    results: [],
  };
}

type DmNotice = { summary: string; details: string[] };

function dmNotice(report: DmDeliveryReport, mode: "channel" | "dm"): DmNotice {
  const sent =
    mode === "dm"
      ? report.sent > 1
        ? `${report.sent}\u00A0messages privés envoyés`
        : `${report.sent}\u00A0message privé envoyé`
      : report.sent > 1
        ? `${report.sent}\u00A0messages envoyés`
        : `${report.sent}\u00A0message envoyé`;
  const skipped = report.skipped
    ? report.skipped > 1
      ? `${report.skipped}\u00A0ignorés (ID Discord manquant)`
      : `${report.skipped}\u00A0ignoré (ID Discord manquant)`
    : "";
  const failed = report.failed
    ? `${report.failed}\u00A0en échec`
    : "";
  const notSent = report.notSent
    ? report.notSent > 1
      ? `${report.notSent}\u00A0non envoyés`
      : `${report.notSent}\u00A0non envoyé`
    : "";
  const details: string[] = [];
  if (report.incompleteReason === "budget")
    details.push(
      "Envoi interrompu pour rester dans le temps imparti. Relancez pour les destinataires restants.",
    );
  else if (report.incompleteReason === "rate_limit")
    details.push(
      "Discord limite le débit. Patientez un peu avant de relancer les destinataires restants.",
    );
  else if (report.incompleteReason === "cap")
    details.push(
      "Le plafond d’envois de cette requête est atteint. Relancez pour les destinataires restants.",
    );
  else if (report.incomplete)
    details.push(
      "L’envoi s’est interrompu. Les destinataires restants n’ont pas été contactés.",
    );
  for (const result of report.results)
    if (result.status !== "SENT")
      details.push(`${result.name} : ${result.detail}`);
  return {
    summary: [sent, skipped, failed, notSent].filter(Boolean).join(", ") + ".",
    details,
  };
}

async function deliverInGroups(
  ids: string[],
  post: (memberIds: string[]) => Promise<DmDeliveryReport>,
  nameOf: (id: string) => string,
) {
  const acc = blankReport();
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += DM_ATTEMPT_CAP)
    groups.push(ids.slice(i, i + DM_ATTEMPT_CAP));
  const keep = (part: DmDeliveryReport, includeDeferred: boolean) => {
    for (const result of part.results) {
      if (!includeDeferred && result.status === "NOT_SENT") continue;
      acc.results.push(result);
    }
    acc.sent += part.sent;
    acc.failed += part.failed;
    acc.skipped += part.skipped;
    if (includeDeferred) acc.notSent += part.notSent;
  };
  for (let g = 0; g < groups.length; g++) {
    let pending = groups[g];
    let stopped = false;
    for (let hop = 0; hop < 3; hop++) {
      let part: DmDeliveryReport;
      try {
        part = await post(pending);
      } catch (error) {
        if (!acc.results.length) throw error;
        acc.incomplete = true;
        const detail =
          error instanceof Error
            ? error.message
            : "Non envoyé : l’envoi a été interrompu.";
        for (const id of groups.slice(g).flat()) {
          if (acc.results.some((result) => result.memberId === id)) continue;
          acc.results.push({
            memberId: id,
            name: nameOf(id),
            status: "NOT_SENT",
            detail,
          });
          acc.notSent += 1;
        }
        return acc;
      }
      const retryCap =
        part.incompleteReason === "cap" &&
        part.retryMemberIds.length > 0 &&
        hop < 2;
      keep(part, !retryCap);
      if (retryCap) {
        pending = part.retryMemberIds;
        continue;
      }
      if (part.incomplete) {
        acc.incomplete = true;
        acc.incompleteReason = part.incompleteReason;
        acc.retryMemberIds = part.retryMemberIds;
        for (const id of groups.slice(g + 1).flat()) {
          const deferred: DmDeliveryResult = {
            memberId: id,
            name: nameOf(id),
            status: "NOT_SENT",
            detail: "Non envoyé : envoi interrompu avant ce groupe.",
          };
          acc.results.push(deferred);
          acc.notSent += 1;
        }
        stopped = true;
      }
      break;
    }
    if (stopped) break;
  }
  return acc;
}
function dmTemplate(kind: string, origin: string) {
  switch (kind) {
    case "AVAILABILITY":
      return `Hey !\n\nPetit rappel : pense à renseigner tes disponibilités pour le prochain enregistrement sur Chronos.\n\nCela permettra à l’équipe de déterminer une date qui convient au maximum de participants.\n\nMerci à toi !\n${origin}`;
    case "TASKS":
      return `Hey !\n\nPetit rappel : pense à vérifier tes tâches en cours sur Chronos et à mettre à jour leur avancement.\n\nMerci à toi !\n${origin}`;
    case "PUBLISH_REVIEW":
      return `Hey !\n\nPetit rappel : des publications attendent peut-être une validation dans l’onglet Publications de Chronos.\n\nMerci à toi !\n${origin}`;
    case "PUBLISH_DUE":
      return `Hey !\n\nPetit rappel : pense à vérifier les prochaines publications prévues dans le calendrier éditorial de Chronos.\n\nMerci à toi !\n${origin}`;
    default:
      return "";
  }
}

// Rappels prives et messages libres via le bot Discord.
function DmPanel({ state }: { state: State }) {
  const [data, setData] = useState<DmTargets | null>(null);
  const [error, setError] = useState("");
  const [kind, setKind] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [testing, setTesting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customContent, setCustomContent] = useState("");
  const [confirmCustom, setConfirmCustom] = useState(false);
  const [pendingCustom, setPendingCustom] = useState<string | null>(null);
  const [notice, setNotice] = useState<DmNotice | null>(null);
  const customRef = useRef<HTMLTextAreaElement>(null);
  const customGenerated = useRef("");
  const sendLock = useRef(false);

  function publish(report: DmDeliveryReport, mode: "channel" | "dm") {
    const next = dmNotice(report, mode);
    if (next.details.length) setNotice(next);
    else {
      setNotice(null);
      toast.success(next.summary);
    }
  }

  function keepError(error: unknown) {
    const message =
      error instanceof Error ? error.message : "L’envoi n’a pas abouti.";
    setNotice({
      summary: "Message privé non envoyé.",
      details: [message],
    });
  }

  async function load() {
    setData(await api<DmTargets>("discord/dm/targets"));
    setError("");
  }
  useEffect(() => {
    let active = true;
    api<DmTargets>("discord/dm/targets")
      .then((d) => {
        if (active) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [state]);

  const kinds = data ? Object.entries(data.kinds) : [];
  const of = (k: string) => data?.targets.filter((t) => t.kind === k) ?? [];
  const sendable = (k: string) => of(k).filter((t) => t.hasDiscordId).length;
  const activeMembers = state.members.filter((m) => m.active);
  const selectableIds = activeMembers
    .filter((m) => !!m.discordId)
    .map((m) => m.id);
  const validSelected = selectedIds.filter((id) => selectableIds.includes(id));

  function toggleMember(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function applyCustom(value: string) {
    customGenerated.current = value;
    setCustomContent(value);
  }

  function prepareManual(k: string) {
    const detected = of(k)
      .filter((t) => t.hasDiscordId)
      .map((t) => t.memberId);
    const defaults = detected.length
      ? detected
      : activeMembers
          .filter(
            (m) =>
              !!m.discordId && (k !== "PUBLISH_REVIEW" || m.role === "ADMIN"),
          )
          .map((m) => m.id);
    setSelectedIds(defaults);
    const next = dmTemplate(k, window.location.origin);
    if (
      customContent !== customGenerated.current &&
      customContent.trim().length > 0
    ) {
      setPendingCustom(next);
      return;
    }
    applyCustom(next);
    customRef.current?.focus();
  }

  async function sendTest() {
    if (sendLock.current) return;
    sendLock.current = true;
    setTesting(true);
    try {
      await api("discord/dm/test", "POST");
      toast.success("Message privé de test envoyé sur Discord.");
      setNotice(null);
    } catch (e) {
      keepError(e);
    } finally {
      sendLock.current = false;
      setTesting(false);
    }
  }

  function memberName(id: string) {
    return state.members.find((member) => member.id === id)?.name ?? "Membre";
  }

  async function send(k: string) {
    if (sendLock.current) return;
    sendLock.current = true;
    setSending(true);
    try {
      const report = await deliverInGroups(
        of(k).map((target) => target.memberId),
        (memberIds) =>
          api<DmDeliveryReport>("discord/dm", "POST", { kind: k, memberIds }),
        memberName,
      );
      publish(report, "dm");
      setKind(null);
      try {
        await load();
      } catch (error) {
        setError(
          error instanceof Error
            ? error.message
            : "Impossible d’actualiser les destinataires.",
        );
      }
    } catch (e) {
      keepError(e);
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  async function sendCustom() {
    if (sendLock.current) return;
    const message = customContent.trim();
    if (!message || message.length > DM_MAX_LENGTH) return;
    sendLock.current = true;
    setSending(true);
    try {
      const report = await deliverInGroups(
        validSelected,
        (memberIds) =>
          api<DmDeliveryReport>("discord/dm/custom", "POST", {
            memberIds,
            content: message,
          }),
        memberName,
      );
      publish(report, "dm");
      setConfirmCustom(false);
      if (report.sent > 0 && report.failed === 0 && !report.incomplete)
        applyCustom("");
    } catch (e) {
      keepError(e);
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.05fr_.95fr]">
      <Panel
        title="Messages privés"
        action={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={testing || sending || !data?.configured}
              onClick={sendTest}
            >
              <Bot size={15} /> {testing ? "Envoi…" : "M’envoyer un DM de test"}
            </Button>
          </div>
        }
      >
        {data && !data.configured && (
          <div className="mb-5 flex items-start gap-3 rounded-lg border bg-muted/30 p-4 text-xs text-muted-foreground [&>svg]:shrink-0">
            <Info size={20} />
            <p>{DISCORD_BOT_SETUP}</p>
          </div>
        )}
        {notice && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <p className="font-medium">{notice.summary}</p>
            {notice.details.length > 0 && (
              <ul className="mt-2 space-y-1">
                {notice.details.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2"
              onClick={() => setNotice(null)}
            >
              Fermer
            </Button>
          </div>
        )}
        {error && (
          <p className="mb-4 text-xs text-destructive" role="alert">
            {error}{" "}
            <Button variant="ghost" size="sm" onClick={() => load().catch((e) => setError((e as Error).message))}>
              <RefreshCw size={14} /> Réessayer
            </Button>
          </p>
        )}
        {!data && !error && (
          <div aria-busy="true" aria-live="polite" className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Calcul des destinataires…
            </p>
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
          </div>
        )}
        {data && (
          <div className="divide-y">
            {kinds.map(([k, label]) => (
              <div key={k} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium">
                    {label}
                    <span className="ml-2 text-muted-foreground">
                      {of(k).length
                        ? `${sendable(k)}\u00A0destinataire${sendable(k) > 1 ? "s" : ""}` +
                          (of(k).length > sendable(k)
                            ? ` · ${of(k).length - sendable(k)}\u00A0sans ID Discord`
                            : "")
                        : "Rien à signaler"}
                    </span>
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {sendable(k) > 0 ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={sending || testing || !data.configured}
                          onClick={() => prepareManual(k)}
                        >
                          À la main
                        </Button>
                        <Button
                          size="sm"
                          disabled={sending || testing || !data.configured}
                          onClick={() => setKind(k)}
                        >
                          <Send size={14} />{" "}
                          {sending && kind === k
                            ? "Envoi…"
                            : `Envoyer (${sendable(k)})`}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        disabled={sending || testing || !data.configured}
                        onClick={() => prepareManual(k)}
                      >
                        <Send size={14} /> Préparer le rappel
                      </Button>
                    )}
                  </div>
                </div>
                {of(k).length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {of(k).map((t) => (
                      <li
                        key={t.memberId}
                        title={
                          (t.label ? t.label + " · " : "") +
                          (t.hasDiscordId
                            ? t.lastSentAt
                              ? "Envoyé " +
                                formatDistanceToNowStrict(new Date(t.lastSentAt), {
                                  locale: fr,
                                  addSuffix: true,
                                })
                              : "Jamais envoyé"
                            : "ID Discord non renseigné : envoi impossible")
                        }
                        className={
                          "flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] " +
                          (t.hasDiscordId ? "" : "opacity-50")
                        }
                        data-testid={"dm-target-" + t.memberId}
                      >
                        <span
                          className="flex size-6 items-center justify-center rounded-full text-xs font-semibold"
                          style={memberTint(t.color)}
                        >
                          {initials(t.name)}
                        </span>
                        {t.name}
                        {t.count > 1 && (
                          <span className="text-muted-foreground">×{t.count}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Écrire un message privé" action={<MessageSquare size={19} />}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {`Destinataires (${validSelected.length}\u00A0sélectionné${validSelected.length > 1 ? "s" : ""})`}
          </span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectableIds.length || sending}
              onClick={() => setSelectedIds(selectableIds)}
            >
              Tous
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!validSelected.length || sending}
              onClick={() => setSelectedIds([])}
            >
              Aucun
            </Button>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {activeMembers.map((m) => {
            const hasId = !!m.discordId;
            const selected = validSelected.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                disabled={!hasId || sending}
                aria-pressed={selected}
                title={
                  hasId
                    ? m.name
                    : "ID Discord non renseigné : envoi impossible"
                }
                onClick={() => toggleMember(m.id)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  selected
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border bg-muted/20 text-muted-foreground hover:text-foreground",
                  !hasId && "cursor-not-allowed opacity-40",
                )}
              >
                <span
                  className="flex size-6 items-center justify-center rounded-full text-xs font-semibold"
                  style={memberTint(m.color)}
                >
                  {initials(m.name)}
                </span>
                {m.name}
              </button>
            );
          })}
        </div>
        <label className="my-4 grid gap-2 text-xs text-muted-foreground">
          Message
          <Textarea
            ref={customRef}
            rows={7}
            placeholder="Hey ! Petit rappel pour le prochain enregistrement…"
            value={customContent}
            onChange={(e) => setCustomContent(e.target.value)}
            disabled={sending}
          />
        </label>
        <p
          role={customContent.length > DM_MAX_LENGTH ? "alert" : undefined}
          className={
            customContent.length > DM_MAX_LENGTH
              ? "text-xs text-destructive"
              : "text-xs text-muted-foreground"
          }
        >
          {customContent.length} / {DM_MAX_LENGTH} caractères.
          {customContent.length > DM_MAX_LENGTH
            ? " Raccourcissez le message : l’envoi est refusé au-delà de cette limite."
            : ""}
        </p>
        <div className="mt-5 flex justify-end">
          <Button
            disabled={
              sending ||
              testing ||
              !data?.configured ||
              !validSelected.length ||
              !customContent.trim() ||
              customContent.trim().length > DM_MAX_LENGTH
            }
            onClick={() => setConfirmCustom(true)}
          >
            <Send size={15} />{" "}
            {sending && confirmCustom
              ? "Envoi…"
              : "Envoyer le message privé"}
          </Button>
        </div>
      </Panel>

      {kind && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !sending) setKind(null);
          }}
        >
          <DialogContent
            onEscapeKeyDown={(e) => {
              if (sending) e.preventDefault();
            }}
            onInteractOutside={(e) => {
              if (sending) e.preventDefault();
            }}
          >
            <DialogTitle className="pr-10 text-xl font-semibold">
              Envoyer « {data?.kinds[kind]} » en privé ?
            </DialogTitle>
            <DialogDescription className="mt-3 text-sm text-muted-foreground">
              {sendable(kind)} membre{sendable(kind) > 1 ? "s" : ""}{" "}
              {sendable(kind) > 1 ? "recevront" : "recevra"} un message privé de
              la part du bot Discord. Les membres sans ID Discord sont ignorés.
              L’envoi part par groupes de {DM_ATTEMPT_CAP}, avec une pause, pour
              respecter les limites de Discord. S’il est interrompu, le résultat
              indique qui n’a pas été contacté.
            </DialogDescription>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" disabled={sending} onClick={() => setKind(null)}>
                Annuler
              </Button>
              <Button disabled={sending} onClick={() => send(kind)}>
                <Send size={15} /> {sending ? "Envoi…" : "Envoyer"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {pendingCustom !== null && (
        <ConfirmDialog
          title="Remplacer le message ?"
          description="Le texte modifié sera perdu."
          confirmLabel="Remplacer"
          onClose={() => setPendingCustom(null)}
          onConfirm={() => {
            applyCustom(pendingCustom);
            customRef.current?.focus();
            return true;
          }}
        />
      )}

      {confirmCustom && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !sending) setConfirmCustom(false);
          }}
        >
          <DialogContent
            onEscapeKeyDown={(e) => {
              if (sending) e.preventDefault();
            }}
            onInteractOutside={(e) => {
              if (sending) e.preventDefault();
            }}
          >
            <DialogTitle className="pr-10 text-xl font-semibold">
              Envoyer ce message privé ?
            </DialogTitle>
            <DialogDescription className="mt-3 text-sm text-muted-foreground">
              {validSelected.length} membre{validSelected.length > 1 ? "s" : ""}{" "}
              {validSelected.length > 1 ? "recevront" : "recevra"} ce message en
              DM via le bot Discord. L’envoi part par groupes de {DM_ATTEMPT_CAP}{" "}
              afin de respecter les limites de Discord.
            </DialogDescription>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                variant="outline"
                disabled={sending}
                onClick={() => setConfirmCustom(false)}
              >
                Annuler
              </Button>
              <Button disabled={sending} onClick={sendCustom}>
                <Send size={15} /> {sending ? "Envoi…" : "Envoyer"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
