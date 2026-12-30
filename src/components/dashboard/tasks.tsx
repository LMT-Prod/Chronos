"use client";
import { NativeSelect } from "@/components/ui/native-select";
import { useState, type ReactNode } from "react";
import { Plus, Pencil, Trash2, ListChecks, type LucideIcon } from "lucide-react";
import { ActionsMenu } from "@/components/ui/actions-menu";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { categories, taskStatuses, type Task } from "@/lib/types";
import {
  sortedTasks,
  overdue,
  frenchDate,
  initials,
} from "@/lib/dashboard-utils";
import { memberTint } from "@/lib/member-color";
import { cn } from "@/lib/utils";
import { Editor, type Props, type Field } from "./shared";

export function Tasks({
  state,
  mutate,
  undoDelete,
  busy: isBusy,
  tasks,
  emissionId,
  allowCreate = true,
  emptyTitle = "Aucune tâche ici",
  emptyDescription = "Une bonne occasion de préparer la suite.",
  emptyIcon = ListChecks,
}: {
  tasks: Task[];
  emissionId?: string;
  allowCreate?: boolean;
  emptyTitle?: ReactNode;
  emptyDescription?: ReactNode;
  emptyIcon?: LucideIcon;
} & Pick<Props, "state" | "mutate" | "undoDelete" | "busy">) {
  const busy = isBusy("tasks");
  const [edit, setEdit] = useState<Task | "new" | null>(null);
  const fields: Field[] = [
    { name: "title", label: "Intitulé", required: true },
    { name: "category", label: "Catégorie", options: categories },
    {
      name: "assigneeId",
      label: "Assigné à",
      options: {
        "": "Non assignée",
        ...Object.fromEntries(
          state.members
            .filter((m) => m.active || tasks.some((t) => t.assigneeId === m.id))
            .map((m) => [m.id, m.name]),
        ),
      },
    },
    { name: "dueDate", label: "Échéance", type: "date" },
    { name: "status", label: "Statut", options: taskStatuses },
  ];
  function createTask() {
    setEdit("new");
  }
  return (
    <>
      <div className="mb-4 divide-y">
        {sortedTasks(tasks).map((t) => {
          const member = state.members.find((m) => m.id === t.assigneeId);
          const done = t.status === "DONE";
          return (
            <div
              className={cn(
                "flex items-start gap-2 py-3",
                done && "[&_strong]:text-muted-foreground [&_strong]:line-through",
              )}
              key={t.id}
            >
              <label
                className={cn(
                  "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border",
                  done
                    ? "border-success/40 bg-success/15"
                    : t.status === "DOING"
                      ? "border-warning/40 bg-warning/15"
                      : "border-input",
                )}
              >
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  checked={done}
                  ref={(node) => {
                    if (node) node.indeterminate = t.status === "DOING";
                  }}
                  aria-label={
                    done
                      ? "Remettre « " + t.title + " » à faire"
                      : "Marquer « " + t.title + " » comme fait"
                  }
                  disabled={busy}
                  onChange={(event) =>
                    mutate(
                      "tasks/" + t.id,
                      "PATCH",
                      {
                        status: event.target.checked ? "DONE" : "TODO",
                      },
                      "Tâche mise à jour.",
                    )
                  }
                />
              </label>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <strong className="min-w-0 flex-1 pt-2.5 text-sm font-medium">
                    {t.title}
                  </strong>
                  <div className="hidden shrink-0 sm:flex">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={"Modifier " + t.title}
                      disabled={busy}
                      onClick={() => setEdit(t)}
                    >
                      <Pencil size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={"Supprimer " + t.title}
                      disabled={busy}
                      onClick={() =>
                        undoDelete({
                          id: t.id,
                          path: "tasks/" + t.id,
                          message: "Tâche supprimée.",
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                  <ActionsMenu
                    className="sm:hidden"
                    label={"Actions pour " + t.title}
                    disabled={busy}
                    actions={[
                      {
                        label: "Modifier",
                        name: "Modifier " + t.title,
                        onSelect: () => setEdit(t),
                      },
                      {
                        label: "Supprimer",
                        name: "Supprimer " + t.title,
                        destructive: true,
                        onSelect: () =>
                          undoDelete({
                            id: t.id,
                            path: "tasks/" + t.id,
                            message: "Tâche supprimée.",
                          }),
                      },
                    ]}
                  />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{categories[t.category as keyof typeof categories]}</span>
                  <span className={overdue(t) ? "text-destructive" : ""}>
                    {t.dueDate ? frenchDate(t.dueDate, "d MMM") : "Sans échéance"}
                    {overdue(t) ? " · En retard" : ""}
                  </span>
                  {member ? (
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-foreground">
                      <span
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
                        style={memberTint(member.color)}
                        aria-hidden="true"
                      >
                        {initials(member.name)}
                      </span>
                      <span className="truncate">{member.name}</span>
                    </span>
                  ) : (
                    <span>Non assignée</span>
                  )}
                </div>
                <NativeSelect
                  className="mt-2 w-full sm:w-36"
                  aria-label={"Statut de " + t.title}
                  value={t.status}
                  disabled={busy}
                  onChange={(e) =>
                    mutate(
                      "tasks/" + t.id,
                      "PATCH",
                      { status: e.target.value },
                      "Tâche mise à jour.",
                    )
                  }
                >
                  {Object.entries(taskStatuses).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>
          );
        })}
      </div>
      {!tasks.length && (
        <EmptyState
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
          action={
            allowCreate ? (
              <Button variant="outline" disabled={busy} onClick={createTask}>
                <Plus size={16} /> Ajouter une tâche
              </Button>
            ) : undefined
          }
        />
      )}
      {allowCreate && tasks.length > 0 && (
        <Button variant="outline" disabled={busy} onClick={createTask}>
          <Plus size={16} /> Ajouter une tâche
        </Button>
      )}
      {edit && (
        <Editor
          title={edit === "new" ? "Nouvelle tâche" : "Modifier la tâche"}
          fields={fields.map((f) => ({
            ...f,
            value:
              edit === "new"
                ? f.name === "category"
                  ? "PREP"
                  : f.name === "status"
                    ? "TODO"
                    : ""
                : String(edit[f.name as keyof Task] ?? ""),
          }))}
          onClose={() => setEdit(null)}
          onSave={(d) =>
            mutate(
              "tasks" + (edit === "new" ? "" : "/" + edit.id),
              edit === "new" ? "POST" : "PATCH",
              {
                ...d,
                assigneeId: d.assigneeId || null,
                dueDate: d.dueDate || null,
                emissionId:
                  emissionId ?? (edit === "new" ? null : edit.emissionId),
              },
              "Tâche enregistrée.",
            )
          }
        />
      )}
    </>
  );
}
