"use client";

import { CircleHelp, Sparkles } from "lucide-react";
import type { TabId } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { tabs } from "./header";

const descriptions: Record<TabId, string> = {
  apercu:
    "Le point de départ : la prochaine émission, les retards, les créneaux communs et les documents de l’équipe.",
  disponibilites:
    "Chacun indique ses créneaux. Chronos calcule les moments où l’équipe peut réellement se retrouver.",
  emissions:
    "Préparez les épisodes : statut, tâches, fil conducteur et ressources liées.",
  equipe:
    "L’annuaire de l’équipe. Les admins y gèrent aussi les demandes et les sessions d’accès.",
  rappels:
    "Générez un rappel des tâches ouvertes et envoyez-le dans le salon Discord de l’équipe.",
  publications:
    "Suivez le calendrier éditorial des réseaux : validation, programmation, médias et commentaires.",
};

const steps = [
  {
    title: "Posez vos disponibilités",
    text: "Dans Disponibilités, indiquez vos créneaux ou utilisez les préréglages. Plus tôt vous les remplissez, plus les créneaux communs sont justes.",
  },
  {
    title: "On prépare l’émission",
    text: "Dans Émissions, créez l’épisode, répartissez les tâches, ordonnez le fil conducteur et partagez les documents.",
  },
  {
    title: "On valide et on communique",
    text: "Dans Publications, suivez les validations et la programmation. Dans Rappels, envoyez le récapitulatif Discord.",
  },
];

export function HelpDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <div className="pr-8">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CircleHelp size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-2xl font-semibold tracking-tight">
                Bienvenue dans Chronos
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-6 text-muted-foreground">
                Votre espace de préparation podcast, des disponibilités jusqu’à
                la publication.
              </DialogDescription>
            </div>
          </div>
        </div>

        <section className="mt-6" aria-labelledby="help-spaces-title">
          <h3
            id="help-spaces-title"
            className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase"
          >
            Les six espaces
          </h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {tabs.map(({ id, label, icon: Icon }) => (
              <article
                key={id}
                className="rounded-xl border bg-background/40 p-3"
              >
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Icon
                    size={16}
                    className="shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {label}
                </div>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  {descriptions[id]}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          className="mt-5 rounded-xl border bg-primary/5 p-4"
          aria-labelledby="help-steps-title"
        >
          <h3
            id="help-steps-title"
            className="flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase"
          >
            <Sparkles size={14} className="text-primary" aria-hidden="true" />
            Le bon réflexe
          </h3>
          <ol className="mt-3 grid gap-3 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-2.5">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground">
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {step.text}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="max-w-md text-xs leading-5 text-muted-foreground">
            Connexion Discord, accès validé par un admin. Chaque modification
            est enregistrée pour toute l’équipe.
          </p>
          <Button onClick={() => onOpenChange(false)}>C’est parti</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
