"use client";
import { useState, type ReactNode } from "react";
import { Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field as LabeledField } from "@/components/ui/field";
import { ColorPalette } from "./color-palette";
import type { State, Mutate, Busy, Doc } from "@/lib/types";
import type { UndoDelete } from "./use-undo-delete";
import { docTypes } from "@/lib/types";
export type Props = {
  state: State;
  currentId: string;
  mutate: Mutate;
  undoDelete: UndoDelete;
  busy: Busy;
};
export function Panel({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("mb-5", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <EmptyState title={children} />;
}
export function SelectOptions({ values }: { values: Record<string, string> }) {
  return Object.entries(values).map(([key, label]) => (
    <option value={key} key={key}>
      {label}
    </option>
  ));
}
export type Field = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: Record<string, string>;
  value?: string | number | null;
  min?: number;
  max?: number;
};
export function Editor({
  title,
  fields,
  onSave,
  onClose,
}: {
  title: string;
  fields: Field[];
  onSave: (data: Record<string, string>) => Promise<boolean>;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(e) => {
          if (saving) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (saving) e.preventDefault();
        }}
      >
        <DialogTitle className="pr-10 text-xl font-semibold">
          {title}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Remplissez les champs puis enregistrez.
        </DialogDescription>
        <form
          className="mt-5 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const data = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Record<string, string>;
            setSaving(true);
            try {
              if (await onSave(data)) onClose();
            } finally {
              setSaving(false);
            }
          }}
        >
          {fields.map((f) =>
            f.type === "color" ? (
              <ColorPalette
                key={f.name}
                name={f.name}
                value={f.value == null ? "" : String(f.value)}
                legend={f.label}
              />
            ) : (
            <LabeledField key={f.name} label={f.label} required={f.required}>
              {f.options ? (
                <NativeSelect
                  name={f.name}
                  defaultValue={f.value ?? ""}
                  required={f.required}
                >
                  <SelectOptions values={f.options} />
                </NativeSelect>
              ) : f.type === "textarea" ? (
                <Textarea
                  name={f.name}
                  defaultValue={f.value ?? ""}
                  required={f.required}
                  rows={4}
                />
              ) : (
                <Input
                  name={f.name}
                  type={f.type || "text"}
                  defaultValue={f.value ?? ""}
                  required={f.required}
                  min={f.min}
                  max={f.max}
                  autoFocus={fields[0] === f}
                />
              )}
            </LabeledField>
            ),
          )}
          <div className="flex flex-wrap justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
            >
              Annuler
            </Button>
            <Button disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
export function Confirm({
  title,
  description = "Cette suppression est définitive.",
  onConfirm,
  onClose,
}: {
  title: string;
  description?: string;
  onConfirm: () => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <ConfirmDialog
      title={title}
      description={description}
      confirmLabel="Supprimer"
      destructive
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
export function Docs({
  docs,
  emissionId,
  mutate,
  undoDelete,
  busy,
}: {
  docs: Doc[];
  emissionId?: string;
  mutate: Mutate;
  undoDelete: UndoDelete;
  busy: boolean;
}) {
  const [edit, setEdit] = useState<Doc | "new" | null>(null);
  return (
    <>
      <div className="mb-4 divide-y">
        {docs.map((d) => (
          <div
            className="flex items-center gap-1 py-3"
            key={d.id}
          >
            <a
              className="flex flex-1 items-center gap-3 text-xs"
              href={d.url}
              target="_blank"
              rel="noreferrer"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md border bg-muted/30 text-muted-foreground">
                <ExternalLink size={17} aria-hidden="true" />
              </span>
              <span>
                {d.title}
                <small className="mt-1 block text-xs text-muted-foreground">
                  {docTypes[d.type as keyof typeof docTypes]}
                </small>
                <span className="sr-only">Ouvre un nouvel onglet</span>
              </span>
            </a>
            <Button
              variant="ghost"
              aria-label={"Modifier " + d.title}
              onClick={() => setEdit(d)}
              disabled={busy}
            >
              <Pencil size={15} />
            </Button>
            <Button
              variant="ghost"
              aria-label={"Supprimer " + d.title}
              onClick={() =>
                undoDelete({
                  id: d.id,
                  path: "docs/" + d.id,
                  message: "Document supprimé.",
                })
              }
              disabled={busy}
            >
              <Trash2 size={15} />
            </Button>
          </div>
        ))}
      </div>
      {!docs.length && <Empty>Aucun document pour le moment.</Empty>}
      <Button variant="outline" onClick={() => setEdit("new")} disabled={busy}>
        <Plus size={16} /> Ajouter un document
      </Button>
      {edit && (
        <Editor
          title={
            edit === "new" ? "Ajouter un document" : "Modifier le document"
          }
          fields={[
            {
              name: "title",
              label: "Titre",
              required: true,
              value: edit === "new" ? "" : edit.title,
            },
            {
              name: "url",
              label: "Lien HTTP(S)",
              type: "url",
              required: true,
              value: edit === "new" ? "" : edit.url,
            },
            {
              name: "type",
              label: "Type",
              options: docTypes,
              value: edit === "new" ? "LINK" : edit.type,
            },
          ]}
          onClose={() => setEdit(null)}
          onSave={(d) =>
            mutate(
              "docs" + (edit === "new" ? "" : "/" + edit.id),
              edit === "new" ? "POST" : "PATCH",
              { ...d, emissionId: emissionId ?? null },
              "Document enregistré.",
            )
          }
        />
      )}
    </>
  );
}
