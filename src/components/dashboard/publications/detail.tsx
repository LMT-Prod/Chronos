"use client";
import { useId, useRef, useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { fr } from "date-fns/locale";
import {
  CheckCircle2,
  ExternalLink,
  Pencil,
  Send,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { frenchDate } from "@/lib/dashboard-utils";
import { httpUrl } from "@/lib/http-url";
import {
  canEditPublication,
  nextStatuses,
} from "@/lib/publications";
import {
  mediaKinds,
  networks,
  publicationStatuses,
  type Episode,
  type Member,
  type Mutate,
  type PublicationItem,
} from "@/lib/types";

export function PublicationDetail({
  publication: p,
  members,
  emissions,
  currentId,
  isAdmin,
  busy,
  mutate,
  onClose,
  onEdit,
  onDelete,
}: {
  publication: PublicationItem;
  members: Member[];
  emissions: Episode[];
  currentId: string;
  isAdmin: boolean;
  busy: boolean;
  mutate: Mutate;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const commentErrorId = useId();
  const [comment, setComment] = useState("");
  const [commentError, setCommentError] = useState("");
  const [statusError, setStatusError] = useState("");
  const isOwner = p.ownerId === currentId;
  const canEdit = canEditPublication({ isAdmin, isOwner });
  const owner = p.ownerId ? members.find((m) => m.id === p.ownerId) : null;
  const emission = p.emissionId
    ? emissions.find((e) => e.id === p.emissionId)
    : null;
  const transitions = nextStatuses(p.status, {
    isAdmin,
    isOwner,
    hasDate: !!p.publishDate,
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-w-2xl"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="flex flex-wrap items-center gap-2 pr-10">
          <Badge className="border-primary/25 bg-primary/10 text-primary">
            {networks[p.network as keyof typeof networks] ?? p.network}
          </Badge>
          <StatusBadge status={p.status} group="publication" />
        </div>
        <DialogTitle
          ref={titleRef}
          tabIndex={-1}
          className="mt-2 pr-10 text-xl font-semibold outline-none"
        >
          {p.title}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Détail et suivi de la publication.
        </DialogDescription>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-y py-3 text-xs text-muted-foreground">
          <span>
            Date :{" "}
            <strong className="font-medium text-foreground">
              {p.publishDate
                ? frenchDate(p.publishDate, "EEEE d MMMM yyyy") +
                  (p.publishTime ? " à " + p.publishTime : "") +
                  " (heure de Paris)"
                : "À définir"}
            </strong>
          </span>
          <span>
            Responsable :{" "}
            <strong className="font-medium text-foreground">
              {owner?.name ?? "Non assigné"}
            </strong>
          </span>
          {emission && (
            <span>
              Émission :{" "}
              <strong className="font-medium text-foreground">
                Ép. {emission.number ?? "—"} · {emission.title}
              </strong>
            </span>
          )}
          {p.validatedBy && (
            <span className="inline-flex items-center gap-1 text-success">
              <CheckCircle2 size={13} aria-hidden="true" /> Validée par{" "}
              {p.validatedBy}
            </span>
          )}
        </div>

        <div className="mt-4">
          <h4 className="mb-1.5 text-xs font-medium text-muted-foreground">
            Texte de la publication
          </h4>
          {p.content ? (
            <p className="rounded-lg border bg-muted/20 p-3 text-sm whitespace-pre-wrap">
              {p.content}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Aucun texte rédigé.</p>
          )}
        </div>

        <div className="mt-4">
          <h4 className="mb-1.5 text-xs font-medium text-muted-foreground">
            Médias ({p.media.length})
          </h4>
          {p.media.length ? (
            <ul className="divide-y rounded-lg border bg-muted/20">
              {p.media.map((m) => {
                const href = httpUrl(m.url);
                const label = m.label || (href ? m.url : "Lien non affichable");
                const body = (
                  <span className="flex min-w-0 items-center gap-2">
                    <Badge className="shrink-0">
                      {mediaKinds[m.kind as keyof typeof mediaKinds] ?? m.kind}
                    </Badge>
                    <span className="truncate">{label}</span>
                  </span>
                );
                return (
                  <li key={m.id} className="px-3 py-2">
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-11 items-center justify-between gap-2 text-xs hover:text-primary"
                      >
                        {body}
                        <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
                        <span className="sr-only">Ouvre un nouvel onglet</span>
                      </a>
                    ) : (
                      <div className="flex min-h-11 items-center text-xs text-muted-foreground">
                        {body}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">Aucun média lié.</p>
          )}
        </div>

        {transitions.length > 0 && (
          <div className="mt-5">
            <h4 className="mb-2 text-xs font-medium text-muted-foreground">
              Changer le statut
            </h4>
            <div className="flex flex-wrap gap-2">
              {transitions.map((next) => (
                <Button
                  key={next}
                  size="sm"
                  variant={next === "CANCELED" ? "outline" : "default"}
                  disabled={busy}
                  onClick={() => {
                    setStatusError("");
                    void mutate(
                      "publications/" + p.id,
                      "PATCH",
                      { status: next },
                      "Statut mis à jour.",
                      setStatusError,
                    );
                  }}
                >
                  {publicationStatuses[next]}
                </Button>
              ))}
            </div>
            {statusError && (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {statusError}
              </p>
            )}
            {p.status === "VALIDATED" && !p.publishDate && (
              <p className="mt-2 text-xs text-muted-foreground">
                Ajoutez une date de publication pour pouvoir passer au statut
                Programmée.
              </p>
            )}
          </div>
        )}

        <div className="mt-5 border-t pt-4">
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Commentaires ({p.comments.length})
          </h4>
          {p.comments.length > 0 ? (
            <ul className="mb-3 max-h-52 space-y-2 overflow-y-auto">
              {p.comments.map((c) => (
                <li
                  key={c.id}
                  className="flex items-start justify-between gap-2 rounded-lg border bg-muted/20 p-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <strong className="font-medium text-foreground">
                        {c.authorName}
                      </strong>
                      <span>
                        {formatDistanceToNowStrict(new Date(c.createdAt), {
                          locale: fr,
                          addSuffix: true,
                        })}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap">{c.content}</p>
                  </div>
                  {(isAdmin || c.authorId === currentId) && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-11 shrink-0"
                      aria-label="Supprimer le commentaire"
                      disabled={busy}
                      onClick={() => {
                        setCommentError("");
                        void mutate(
                          "publications/comments/" + c.id,
                          "DELETE",
                          undefined,
                          "Commentaire supprimé.",
                          setCommentError,
                        );
                      }}
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-3 text-xs text-muted-foreground">
              Aucun commentaire pour l’instant.
            </p>
          )}
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!comment.trim() || busy) return;
              setCommentError("");
              if (
                await mutate(
                  `publications/${p.id}/comments`,
                  "POST",
                  {
                    content: comment.trim(),
                  },
                  "Commentaire ajouté.",
                  setCommentError,
                )
              )
                setComment("");
            }}
          >
            <Input
              placeholder="Ajouter un commentaire interne…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              disabled={busy}
              aria-label="Commentaire"
              aria-invalid={commentError ? true : undefined}
              aria-describedby={commentError ? commentErrorId : undefined}
            />
            <Button type="submit" disabled={busy || !comment.trim()} aria-label="Envoyer le commentaire">
              <Send size={15} />
            </Button>
          </form>
          {commentError && (
            <p id={commentErrorId} role="alert" className="mt-2 text-xs text-destructive">
              {commentError}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <>
                <Button variant="outline" onClick={onEdit} disabled={busy}>
                  <Pencil size={15} /> Modifier
                </Button>
                <Button variant="destructive" onClick={onDelete} disabled={busy}>
                  <Trash2 size={15} /> Supprimer
                </Button>
              </>
            ) : (
              <p className="max-w-md text-xs text-muted-foreground">
                Seuls le responsable ou un admin peuvent modifier cette
                publication, changer son statut ou la programmer. Vous pouvez
                la consulter et la commenter.
              </p>
            )}
          </div>
          <Button variant="outline" onClick={onClose}>
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
