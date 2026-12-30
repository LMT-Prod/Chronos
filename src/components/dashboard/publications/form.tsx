"use client";
import { useId, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { isCalendarDay } from "@/lib/dashboard-utils";
import { httpUrl } from "@/lib/http-url";
import { validatedStatuses } from "@/lib/publications";
import {
  mediaKinds,
  networks,
  type Episode,
  type Member,
  type Mutate,
  type PublicationItem,
} from "@/lib/types";
import { SelectOptions } from "../shared";

type MediaDraft = { kind: string; label: string; url: string };
type Draft = {
  title: string;
  network: string;
  publishDate: string;
  publishTime: string;
  ownerId: string;
  emissionId: string;
  content: string;
  media: MediaDraft[];
};
type FieldErrors = {
  title?: string;
  publishDate?: string;
  publishTime?: string;
  media?: Record<number, string>;
  form?: string;
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

function wallClock(value: string) {
  const match = TIME_RE.exec(value);
  if (!match) return null;
  return match[1] + ":" + match[2];
}

function sameDraft(a: Draft, b: Draft) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function PublicationForm({
  publication,
  members,
  emissions,
  currentId,
  isAdmin,
  mutate,
  initialDate,
  onClose,
}: {
  publication: PublicationItem | null;
  members: Member[];
  emissions: Episode[];
  currentId: string;
  isAdmin: boolean;
  mutate: Mutate;
  initialDate?: string;
  onClose: () => void;
}) {
  const formErrorId = useId();
  const titleRef = useRef<HTMLInputElement>(null);
  const submitLock = useRef(false);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [baseline] = useState<Draft>(() => ({
    title: publication?.title ?? "",
    network: publication?.network ?? "INSTAGRAM",
    publishDate: publication?.publishDate ?? initialDate ?? "",
    publishTime: publication?.publishTime ?? "",
    ownerId: publication?.ownerId ?? currentId,
    emissionId: publication?.emissionId ?? "",
    content: publication?.content ?? "",
    media:
      publication?.media.map((item) => ({
        kind: item.kind,
        label: item.label ?? "",
        url: item.url,
      })) ?? [],
  }));
  const [title, setTitle] = useState(baseline.title);
  const [network, setNetwork] = useState(baseline.network);
  const [publishDate, setPublishDate] = useState(baseline.publishDate);
  const [publishTime, setPublishTime] = useState(baseline.publishTime);
  const [ownerId, setOwnerId] = useState(baseline.ownerId);
  const [emissionId, setEmissionId] = useState(baseline.emissionId);
  const [content, setContent] = useState(baseline.content);
  const [media, setMedia] = useState<MediaDraft[]>(baseline.media);
  const willResetValidation =
    !!publication && !isAdmin && validatedStatuses.includes(publication.status);
  const draft: Draft = {
    title,
    network,
    publishDate,
    publishTime,
    ownerId,
    emissionId,
    content,
    media,
  };
  const dirty = !sameDraft(draft, baseline);

  function requestClose() {
    if (saving) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  }

  function validate(): FieldErrors | null {
    const next: FieldErrors = {};
    if (!title.trim()) next.title = "Indiquez un titre.";
    if (publishDate && !isCalendarDay(publishDate))
      next.publishDate = "Cette date n’existe pas.";
    if (publishTime && !wallClock(publishTime))
      next.publishTime = "Indiquez une heure valide (heure de Paris).";
    const mediaErrors: Record<number, string> = {};
    media.forEach((row, index) => {
      if (!row.url.trim()) return;
      if (!httpUrl(row.url))
        mediaErrors[index] = "Le lien doit commencer par http:// ou https://.";
    });
    if (Object.keys(mediaErrors).length) next.media = mediaErrors;
    return next.title || next.publishDate || next.publishTime || next.media
      ? next
      : null;
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        className="max-w-2xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (saving || dirty) event.preventDefault();
          if (!saving && dirty) setConfirmDiscard(true);
        }}
        onInteractOutside={(event) => {
          if (saving || dirty) event.preventDefault();
          if (!saving && dirty) setConfirmDiscard(true);
        }}
      >
        <DialogTitle className="pr-10 text-xl font-semibold">
          {publication ? "Modifier la publication" : "Nouvelle publication"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Renseignez les détails de la publication et ses médias.
        </DialogDescription>
        {willResetValidation && (
          <p className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
            Cette publication est déjà validée : l’enregistrer la renverra en
            attente de validation.
          </p>
        )}
        {errors.form && (
          <p
            id={formErrorId}
            role="alert"
            className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            {errors.form}
          </p>
        )}
        <form
          className="mt-5 space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (submitLock.current || saving) return;
            const found = validate();
            if (found) {
              setErrors(found);
              if (found.title) titleRef.current?.focus();
              return;
            }
            submitLock.current = true;
            setSaving(true);
            setErrors({});
            try {
              const payload = {
                title: title.trim(),
                network,
                publishDate: publishDate || null,
                publishTime: publishTime ? wallClock(publishTime) : null,
                ownerId: ownerId || null,
                emissionId: emissionId || null,
                content: content.trim() || null,
                media: media
                  .filter((item) => item.url.trim())
                  .map((item) => ({
                    kind: item.kind,
                    label: item.label.trim() || null,
                    url: item.url.trim(),
                  })),
              };
              const ok = await mutate(
                publication ? "publications/" + publication.id : "publications",
                publication ? "PATCH" : "POST",
                payload,
                "Publication enregistrée.",
                (message) => setErrors({ form: message }),
              );
              if (ok) onClose();
            } finally {
              submitLock.current = false;
              setSaving(false);
            }
          }}
        >
          <Field label="Titre interne" required error={errors.title}>
            <Input
              ref={titleRef}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Teaser Ép. 12 — Reel vertical"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Réseau social">
              <NativeSelect
                value={network}
                onChange={(e) => setNetwork(e.target.value)}
              >
                <SelectOptions values={networks} />
              </NativeSelect>
            </Field>
            <Field label="Responsable">
              <NativeSelect
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
              >
                <option value="">Non assigné</option>
                {members
                  .filter((m) => m.active || m.id === ownerId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Date prévue (Paris)"
              hint="Jour calendaire à Paris."
              error={errors.publishDate}
            >
              <Input
                type="date"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
              />
            </Field>
            <Field
              label="Heure prévue (Paris)"
              hint="Heure de Paris, sans conversion."
              error={errors.publishTime}
            >
              <Input
                type="time"
                step={60}
                value={publishTime}
                onChange={(e) => setPublishTime(e.target.value)}
              />
            </Field>
            <Field label="Émission liée (optionnel)">
              <NativeSelect
                value={emissionId}
                onChange={(e) => setEmissionId(e.target.value)}
              >
                <option value="">Aucune</option>
                {emissions.map((episode) => (
                  <option key={episode.id} value={episode.id}>
                    Ép. {episode.number ?? "—"} · {episode.title}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Texte de la publication">
            <Textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Légende, hashtags, appel à l’action…"
            />
          </Field>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                Médias (liens HTTP/HTTPS)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setMedia((list) => [
                    ...list,
                    { kind: "IMAGE", label: "", url: "" },
                  ])
                }
              >
                <Plus size={14} /> Ajouter un média
              </Button>
            </div>
            {media.map((row, index) => (
              <div
                key={index}
                className="grid items-center gap-2 rounded-lg border bg-muted/20 p-2 sm:grid-cols-[8rem_1fr_1.4fr_auto]"
              >
                <NativeSelect
                  aria-label={`Type du média ${index + 1}`}
                  value={row.kind}
                  onChange={(e) =>
                    setMedia((list) =>
                      list.map((item, idx) =>
                        idx === index ? { ...item, kind: e.target.value } : item,
                      ),
                    )
                  }
                >
                  <SelectOptions values={mediaKinds} />
                </NativeSelect>
                <Input
                  aria-label={`Libellé du média ${index + 1}`}
                  placeholder="Libellé (ex. Miniature)"
                  value={row.label}
                  onChange={(e) =>
                    setMedia((list) =>
                      list.map((item, idx) =>
                        idx === index ? { ...item, label: e.target.value } : item,
                      ),
                    )
                  }
                />
                <div className="grid gap-1">
                  <Input
                    type="url"
                    required
                    aria-label={`Lien du média ${index + 1}`}
                    aria-invalid={errors.media?.[index] ? true : undefined}
                    placeholder="https://…"
                    value={row.url}
                    onChange={(e) =>
                      setMedia((list) =>
                        list.map((item, idx) =>
                          idx === index ? { ...item, url: e.target.value } : item,
                        ),
                      )
                    }
                  />
                  {errors.media?.[index] ? (
                    <span role="alert" className="text-xs text-destructive">
                      {errors.media[index]}
                    </span>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Retirer le média ${index + 1}`}
                  onClick={() =>
                    setMedia((list) => list.filter((_, idx) => idx !== index))
                  }
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={requestClose}
              disabled={saving}
            >
              Annuler
            </Button>
            <Button disabled={saving || !title.trim()}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
      {confirmDiscard && (
        <ConfirmDialog
          title="Abandonner les modifications ?"
          description="Les informations saisies ne sont pas enregistrées."
          confirmLabel="Abandonner"
          cancelLabel="Continuer la saisie"
          destructive
          onClose={() => setConfirmDiscard(false)}
          onConfirm={() => {
            onClose();
            return true;
          }}
        />
      )}
    </Dialog>
  );
}
