"use client";
import { Access } from "./access";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { Crown, Plus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, Editor, Confirm, type Props, type Field } from "./shared";
import { PageHeader } from "@/components/ui/page-header";
import { NavCount } from "./header";
import type { AccessState, Member } from "@/lib/types";
import { initials } from "@/lib/dashboard-utils";
import { memberTint, DEFAULT_MEMBER_COLOR } from "@/lib/member-color";
import { teamHref, type TeamSection } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const roleLabels = { ADMIN: "Admin", MEMBER: "Membre" } as const;

function SectionTab({
  href,
  selected,
  children,
}: {
  href: string;
  selected: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      role="tab"
      aria-selected={selected}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-primary bg-primary/15 text-foreground"
          : "border-border text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

export function Team({
  state,
  currentId,
  mutate,
  busy: isBusy,
  section,
  pendingCount,
  access,
  accessAt,
  accessError,
  refreshAccess,
}: Props & {
  section: TeamSection;
  pendingCount: number;
  access: AccessState | null;
  accessAt: number | null;
  accessError: string;
  refreshAccess: () => Promise<void>;
}) {
  const busy = isBusy("members");
  const [edit, setEdit] = useState<Member | "new" | null>(null);
  const [remove, setRemove] = useState<Member | null>(null);
  const admin = state.members.find((m) => m.id === currentId)?.role === "ADMIN";
  const shown: TeamSection = admin && section === "acces" ? "acces" : "membres";
  const profileFields: Field[] = [
    { name: "name", label: "Nom", required: true },
    { name: "color", label: "Couleur", type: "color" },
    { name: "discordId", label: "ID Discord (optionnel)" },
  ];
  const adminFields: Field[] = [
    ...profileFields,
    {
      name: "role",
      label: "Rôle",
      options: roleLabels,
    },
    {
      name: "active",
      label: "Participation",
      options: { true: "Actif", false: "Inactif" },
    },
  ];
  const fields = admin ? adminFields : profileFields;
  const last = (m: Member) =>
    m.active &&
    m.role === "ADMIN" &&
    state.members.filter((item) => item.active && item.role === "ADMIN").length ===
      1;
  return (
    <>
      <PageHeader
        title="Plusieurs voix. Une même équipe."
        description={
          shown === "acces"
            ? "Discord confirme l’identité. Vous décidez qui entre dans le studio."
            : "Les admins ont les derniers mots : validation du fil conducteur et suppression des émissions."
        }
        action={
          admin && shown === "membres" ? (
            <Button onClick={() => setEdit("new")} disabled={busy}>
              <Plus size={17} /> Ajouter un membre
            </Button>
          ) : undefined
        }
      />
      <nav className="mb-6" aria-label="Sections de l’équipe">
        <div role="tablist" className="flex flex-wrap gap-2">
          <SectionTab href={teamHref("membres")} selected={shown === "membres"}>
            Membres
          </SectionTab>
          {admin ? (
            <SectionTab href={teamHref("acces")} selected={shown === "acces"}>
              Accès
              <NavCount
                count={pendingCount}
                label={
                  pendingCount > 1
                    ? "demandes d’accès en attente"
                    : "demande d’accès en attente"
                }
              />
            </SectionTab>
          ) : null}
        </div>
      </nav>
      {shown === "acces" && admin ? (
        <div role="tabpanel" aria-label="Accès">
          <Access
            state={state}
            mutate={mutate}
            busy={isBusy}
            access={access}
            accessAt={accessAt}
            error={accessError}
            refresh={refreshAccess}
          />
        </div>
      ) : (
        <div role="tabpanel" aria-label="Membres">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {state.members.map((m) => {
              const canEdit = admin || m.id === currentId;
              return (
                <li key={m.id}>
                  <Panel
                    className="mb-0 h-full"
                    title={m.name}
                    action={
                      m.role === "ADMIN" ? (
                        <span className="text-primary">
                          <Crown size={18} aria-hidden="true" />
                          <span className="sr-only">Admin</span>
                        </span>
                      ) : undefined
                    }
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex size-14 shrink-0 items-center justify-center rounded-full text-xl font-semibold"
                        style={memberTint(m.color)}
                      >
                        {initials(m.name)}
                      </span>
                      <div>
                        <strong className="text-xs font-medium">
                          {m.role === "ADMIN" ? "Admin" : "Membre"}
                        </strong>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {m.active ? "Actif dans l’équipe" : "Inactif"}
                          {m.id === currentId ? " · Vous" : ""}
                        </p>
                      </div>
                    </div>
                    <p className="border-b py-4 text-xs text-muted-foreground">
                      Discord : {m.discordId || "ID non renseigné"}
                    </p>
                    {canEdit && (
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <Button
                          variant="outline"
                          disabled={busy}
                          aria-label={"Modifier " + m.name}
                          onClick={() => setEdit(m)}
                        >
                          <Pencil size={15} /> Modifier
                        </Button>
                        {admin ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={"Supprimer " + m.name}
                            disabled={busy}
                            onClick={() => {
                              if (last(m))
                                toast.error("Il faut garder au moins un admin");
                              else setRemove(m);
                            }}
                          >
                            <Trash2 size={17} />
                          </Button>
                        ) : null}
                      </div>
                    )}
                  </Panel>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {edit && (
        <Editor
          title={edit === "new" ? "Nouveau membre" : "Modifier " + edit.name}
          fields={fields.map((f) => ({
            ...f,
            value:
              edit === "new"
                ? f.name === "color"
                  ? DEFAULT_MEMBER_COLOR
                  : f.name === "role"
                    ? "MEMBER"
                    : f.name === "active"
                      ? "true"
                      : ""
                : String(edit[f.name as keyof Member] ?? ""),
          }))}
          onClose={() => setEdit(null)}
          onSave={async (d) => {
            const profile = {
              name: d.name,
              color: d.color,
              discordId: d.discordId || null,
            };
            if (
              admin &&
              edit !== "new" &&
              last(edit) &&
              (d.role !== "ADMIN" || d.active === "false")
            ) {
              toast.error("Il faut garder au moins un admin");
              return false;
            }
            return mutate(
              "members" + (edit === "new" ? "" : "/" + edit.id),
              edit === "new" ? "POST" : "PATCH",
              admin
                ? { ...profile, role: d.role, active: d.active === "true" }
                : profile,
              "Membre enregistré.",
            );
          }}
        />
      )}
      {remove && (
        <Confirm
          title={"Supprimer " + remove.name + " ?"}
          onClose={() => setRemove(null)}
          onConfirm={() =>
            mutate("members/" + remove.id, "DELETE", undefined, "Membre retiré.")
          }
        />
      )}
    </>
  );
}
