"use client";
import { commonWindows, minuteLabel } from "@/lib/planning";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCheck,
  ClipboardList,
  Clock3,
  Radio,
  Users,
} from "lucide-react";
import { Panel, Docs, type Props } from "./shared";
import { Tasks } from "./tasks";
import { StatusBadge } from "@/components/ui/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import {
  publicationHref,
  tabHref,
  taskFilterFromParam,
  tasksHref,
  teamHref,
  type TaskFilter,
} from "@/lib/navigation";
import {
  availabilityGaps,
  calendarDaysUntil,
  comingDays,
  myOpenTasks,
  publicationActions,
  type PublicationActionKind,
} from "@/lib/overview";
import {
  commonSlots,
  dayKey,
  frenchDate,
  threshold,
  weekDays,
} from "@/lib/dashboard-utils";
import { networks, slots, type AccessState } from "@/lib/types";
import { cn } from "@/lib/utils";

const actionLabels: Record<PublicationActionKind, string> = {
  validate: "À valider",
  continue: "À poursuivre",
  schedule: "À programmer",
  publish: "À publier",
};

const taskFilterLabels: Record<TaskFilter, string> = {
  moi: "Assignées à moi",
  tous: "Toutes",
  retard: "À ne pas laisser traîner",
};

function TabLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      scroll={href.startsWith("#") ? undefined : false}
      className={cn(
        "inline-flex min-h-11 items-center gap-1 rounded-md text-xs font-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      {children}
      <ArrowUpRight size={14} aria-hidden="true" />
    </Link>
  );
}

export function Overview(
  props: Props & {
    accessRequests: AccessState["requests"] | null;
    taskFilter?: string;
  },
) {
  const { state, currentId, mutate, undoDelete, busy, accessRequests } = props;
  const router = useRouter();
  const taskFilter = taskFilterFromParam(props.taskFilter);
  const [now, setNow] = useState(() => Date.now());
  function selectTaskFilter(id: TaskFilter) {
    const params = new URLSearchParams(window.location.search);
    params.set("taches", id);
    router.replace("/?" + params.toString(), { scroll: false });
  }
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const view = useMemo(() => {
    const today = dayKey(new Date(now));
    const member = state.members.find((item) => item.id === currentId);
    const isAdmin = member?.role === "ADMIN";
    const active = state.members.filter((item) => item.active);
    const week = weekDays().map((date) => dayKey(date));
    const horizon = comingDays(now);
    const windows = state.timeWindows || [];
    const upcoming = state.emissions
      .filter(
        (emission) =>
          emission.date &&
          !["RECORDED", "PUBLISHED"].includes(emission.status) &&
          calendarDaysUntil(emission.date, now) >= 0,
      )
      .sort((a, b) =>
        (a.date! + (a.time || "")).localeCompare(b.date! + (b.time || "")),
      )[0];
    const days = upcoming?.date ? calendarDaysUntil(upcoming.date, now) : 0;
    const tasks = myOpenTasks(state.tasks, currentId, today);
    const publications = publicationActions(
      state.publications,
      currentId,
      !!isAdmin,
      today,
    );
    const gaps = availabilityGaps(
      currentId,
      horizon,
      state.availability,
      windows,
    );
    const weekPublications = state.publications
      .filter(
        (item) =>
          item.status !== "CANCELED" &&
          !!item.publishDate &&
          week.includes(item.publishDate),
      )
      .sort((a, b) =>
        (a.publishDate! + (a.publishTime || "")).localeCompare(
          b.publishDate! + (b.publishTime || ""),
        ),
      );
    const exactCommon = commonWindows(state.members, windows)
      .filter((slot) => week.includes(slot.date) && slot.date >= today)
      .slice(0, 4)
      .map((slot) => {
        const present = new Set(
          windows
            .filter(
              (item) =>
                item.date === slot.date &&
                item.status === "YES" &&
                item.startMinute < slot.endMinute &&
                item.endMinute > slot.startMinute,
            )
            .map((item) => item.memberId),
        );
        return {
          key: slot.date + slot.startMinute,
          date: slot.date,
          label: `${minuteLabel(slot.startMinute)}–${minuteLabel(slot.endMinute)}`,
          count: slot.count,
          missing: active
            .filter((person) => !present.has(person.id))
            .map((person) => person.name),
        };
      });
    const halfDays = commonSlots(state.members, state.availability)
      .filter((slot) => week.includes(slot.date) && slot.date >= today)
      .slice(0, 4)
      .map((slot) => ({
        key: slot.date + slot.slot,
        date: slot.date,
        label: slots[slot.slot as keyof typeof slots],
        count: slot.count,
        missing: active
          .filter(
            (person) =>
              !state.availability.some(
                (entry) =>
                  entry.memberId === person.id &&
                  entry.date === slot.date &&
                  entry.slot === slot.slot &&
                  entry.status === "YES",
              ),
          )
          .map((person) => person.name),
      }));
    return {
      today,
      member,
      isAdmin: !!isAdmin,
      active,
      upcoming,
      days,
      tasks,
      publications,
      gaps,
      weekPublications,
      meetings: exactCommon.length ? exactCommon : halfDays,
      preparing: state.emissions.filter((item) =>
        ["PREP", "READY"].includes(item.status),
      ).length,
      done: state.tasks.filter((item) => item.status === "DONE").length,
    };
  }, [state, currentId, now]);

  const filteredTasks = useMemo(() => {
    if (taskFilter === "retard")
      return state.tasks.filter(
        (task) =>
          !!task.dueDate &&
          task.dueDate < view.today &&
          task.status !== "DONE",
      );
    if (taskFilter === "moi")
      return state.tasks.filter((task) => task.assigneeId === currentId);
    return state.tasks;
  }, [state.tasks, taskFilter, currentId, view.today]);

  const actionRows = [
    ...view.tasks.late.slice(0, 4).map((task) => ({
      key: task.id,
      href: task.emissionId ? tabHref("emissions") : tasksHref("retard"),
      title: task.title,
      meta: "En retard" + (task.dueDate ? " · " + frenchDate(task.dueDate, "d MMM") : ""),
      tone: "danger" as const,
    })),
    ...view.tasks.upcoming.slice(0, 3).map((task) => ({
      key: task.id,
      href: task.emissionId ? tabHref("emissions") : tasksHref("moi"),
      title: task.title,
      meta: task.dueDate
        ? frenchDate(task.dueDate, "EEE d MMM")
        : "Sans échéance",
      tone: "neutral" as const,
    })),
    ...view.publications.slice(0, 4).map(({ publication, kind }) => ({
      key: publication.id,
      href: publicationHref(publication.id),
      title: publication.title,
      meta: actionLabels[kind],
      tone: kind === "validate" ? ("warning" as const) : ("neutral" as const),
    })),
  ];

  return (
    <>
      <PageHeader
        title={`Bonjour ${view.member?.name ?? ""}.`}
        description="Ce qui vous attend maintenant."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1.45fr_.9fr]">
        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold">À faire pour vous</h2>
          <ul className="mt-3 divide-y">
            {actionRows.map((row) => (
              <li key={row.key}>
                <Link
                  href={row.href}
                  scroll={row.href.includes("#") ? undefined : false}
                  className="flex min-h-11 items-center gap-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={cn(
                      "size-2 shrink-0 rounded-full",
                      row.tone === "danger"
                        ? "bg-destructive"
                        : row.tone === "warning"
                          ? "bg-warning"
                          : "bg-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {row.title}
                    </span>
                    <span
                      className={cn(
                        "block text-xs",
                        row.tone === "danger"
                          ? "text-destructive"
                          : "text-muted-foreground",
                      )}
                    >
                      {row.meta}
                    </span>
                  </span>
                  <ArrowUpRight
                    size={16}
                    className="shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
          {!actionRows.length && (
            <EmptyState
              icon={CheckCheck}
              title="Rien d’urgent pour vous"
              description="Aucune tâche en retard, ni publication qui vous attend."
            />
          )}
          <div className="mt-3 border-t pt-3">
            <Link
              href={tabHref("disponibilites")}
              scroll={false}
              className="flex min-h-11 items-center justify-between gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>
                <span className="block text-sm font-medium">
                  {view.gaps.length
                    ? "Disponibilités à renseigner"
                    : "Disponibilités à jour"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {view.gaps.length
                    ? view.gaps
                        .slice(0, 3)
                        .map((date) => frenchDate(date, "EEE d MMM"))
                        .join(", ") +
                      (view.gaps.length > 3
                        ? ` et ${view.gaps.length - 3} autre${view.gaps.length - 3 > 1 ? "s" : ""}`
                        : "")
                    : "Votre semaine est renseignée."}
                </span>
              </span>
              <span className="shrink-0 text-xs font-medium text-primary">
                Ouvrir
              </span>
            </Link>
            {view.isAdmin && accessRequests === null && (
              <Skeleton className="mt-3 h-11" />
            )}
            {view.isAdmin && accessRequests && accessRequests.length > 0 && (
              <Link
                href={teamHref("acces")}
                scroll={false}
                className="mt-1 flex min-h-11 items-center justify-between gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>
                  <span className="block text-sm font-medium">
                    {accessRequests.length} demande
                    {accessRequests.length > 1 ? "s" : ""} d’accès
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {accessRequests
                      .slice(0, 3)
                      .map((request) => request.name)
                      .join(", ")}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium text-primary">
                  Voir
                </span>
              </Link>
            )}
          </div>
        </section>

        <section className="rounded-xl border bg-card bg-linear-to-br from-primary/5 to-transparent p-4 sm:p-5">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-muted-foreground">
            <span
              className="inline-block size-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            Prochain enregistrement
          </p>
          {view.upcoming ? (
            <>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <StatusBadge status={view.upcoming.status} />
                  <h2 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl">
                    {view.upcoming.number ? `Ép. ${view.upcoming.number} · ` : ""}
                    {view.upcoming.title}
                  </h2>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <CalendarDays size={16} aria-hidden="true" />
                    {frenchDate(view.upcoming.date!)}
                    <Clock3 size={16} aria-hidden="true" />
                    {view.upcoming.time || "Heure à définir"}
                  </p>
                </div>
                <div className="shrink-0 sm:text-right">
                  {view.days === 0 ? (
                    <p className="text-2xl font-semibold text-primary">
                      Aujourd’hui
                    </p>
                  ) : (
                    <>
                      <p
                        className="text-5xl leading-none font-semibold tracking-tighter text-primary"
                        aria-hidden="true"
                      >
                        {view.days}
                      </p>
                      <p className="mt-1 text-xs tracking-wide text-muted-foreground">
                        <span className="sr-only">{`${view.days}\u00A0`}</span>
                        {view.days > 1 ? "jours restants" : "jour restant"}
                      </p>
                    </>
                  )}
                </div>
              </div>
              <TabLink href={tabHref("emissions")} className="mt-5">
                Préparer l’émission
              </TabLink>
            </>
          ) : (
            <>
              <h2 className="mt-4 text-xl font-semibold tracking-tight">
                La prochaine histoire reste à écrire.
              </h2>
              <p className="mt-2 text-xs text-muted-foreground">
                Aucune émission à venir planifiée.
              </p>
              <TabLink href={tabHref("emissions")} className="mt-5">
                Planifier une émission
              </TabLink>
            </>
          )}
        </section>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel
          title="On se retrouve quand ?"
          action={
            <TabLink href={tabHref("disponibilites")}>Voir le planning</TabLink>
          }
        >
          <p className="text-xs text-muted-foreground">
            Créneaux communs de cette semaine, heures de Paris. Seuil :{" "}
            {threshold(view.active.length)} personnes.
          </p>
          {view.meetings.length ? (
            <ul className="mt-3 divide-y">
              {view.meetings.map((meeting) => (
                <li key={meeting.key} className="py-3 text-sm">
                  <div className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">
                        {frenchDate(meeting.date, "EEE d MMM")}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {meeting.label}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-success">
                      {meeting.count}/{view.active.length}
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                    aria-hidden="true"
                  >
                    <div
                      className="h-2 rounded-full bg-success"
                      style={{
                        width: `${Math.round((meeting.count / Math.max(1, view.active.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  {meeting.missing.length > 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      Il manque{" "}
                      {meeting.missing.slice(0, 3).join(", ")}
                      {meeting.missing.length > 3
                        ? ` et ${meeting.missing.length - 3} autre${meeting.missing.length - 3 > 1 ? "s" : ""}`
                        : ""}
                      .
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="Pas encore de créneau commun"
              description="Renseignez vos disponibilités pour cette semaine."
              action={
                <Button variant="outline" asChild>
                  <Link href={tabHref("disponibilites")} scroll={false}>
                    Ouvrir le planning
                  </Link>
                </Button>
              }
            />
          )}
        </Panel>

        <Panel
          title="Publications de la semaine"
          action={
            <TabLink href={tabHref("publications")}>Tout voir</TabLink>
          }
        >
          {view.weekPublications.length ? (
            <ul className="divide-y">
              {view.weekPublications.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <Link
                    href={publicationHref(item.id)}
                    scroll={false}
                    className="flex min-h-11 items-center justify-between gap-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {item.title}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {item.publishDate
                          ? frenchDate(item.publishDate, "EEE d MMM")
                          : "Sans date"}
                        {item.publishTime ? " · " + item.publishTime : ""}
                        {" · "}
                        {networks[item.network as keyof typeof networks] ??
                          item.network}
                      </span>
                    </span>
                    <StatusBadge
                      status={item.status}
                      group="publication"
                      className="shrink-0"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Rien de prévu cette semaine"
              description="Les publications datées de la semaine apparaîtront ici."
              action={
                <Button variant="outline" asChild>
                  <Link href={tabHref("publications")} scroll={false}>
                    Ouvrir les publications
                  </Link>
                </Button>
              }
            />
          )}
        </Panel>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-medium text-muted-foreground">
          En bref
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href={tabHref("emissions")}
            scroll={false}
            className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <StatCard
              icon={Radio}
              label="Émissions en préparation"
              value={view.preparing}
              hint="à faire vivre au micro"
            />
          </Link>
          <Link
            href={tasksHref("tous")}
            className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <StatCard
              icon={CheckCheck}
              label="Tâches terminées"
              value={view.done}
              hint={`sur ${state.tasks.length} dans Chronos`}
            />
          </Link>
          <Link
            href={tabHref("equipe")}
            scroll={false}
            className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <StatCard
              icon={Users}
              label="Dans l’équipe"
              value={view.active.length}
              hint="voix pour un même podcast"
            />
          </Link>
        </div>
      </section>

      <div id="taches" className="mt-8 scroll-mt-24">
        <Panel title="Toutes les tâches">
          <div
            role="group"
            aria-label="Filtrer les tâches"
            className="mb-4 flex flex-wrap gap-2"
          >
            {(Object.keys(taskFilterLabels) as TaskFilter[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={taskFilter === id}
                className={cn(
                  "min-h-11 rounded-md border px-3 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  taskFilter === id
                    ? "border-primary bg-primary/15 text-foreground"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
                onClick={() => selectTaskFilter(id)}
              >
                {taskFilterLabels[id]}
              </button>
            ))}
          </div>
          <Tasks
            state={state}
            mutate={mutate}
            undoDelete={undoDelete}
            busy={busy}
            tasks={filteredTasks}
            allowCreate={taskFilter !== "retard"}
            emptyIcon={taskFilter === "retard" ? CheckCheck : ClipboardList}
            emptyTitle={
              taskFilter === "retard"
                ? "Rien en retard"
                : taskFilter === "moi"
                  ? "Aucune tâche pour vous"
                  : "Aucune tâche pour le moment"
            }
            emptyDescription={
              taskFilter === "retard"
                ? "Bonne nouvelle : aucune tâche ne traîne."
                : taskFilter === "moi"
                  ? "Les tâches qui vous sont assignées apparaîtront ici."
                  : "Une bonne occasion de préparer la suite."
            }
          />
        </Panel>
      </div>

      <Panel title="Les essentiels de LMT Media" className="mt-5">
        <Docs
          docs={state.commonDocs}
          mutate={mutate}
          undoDelete={undoDelete}
          busy={busy("docs")}
        />
      </Panel>
    </>
  );
}
