import { addDays, differenceInCalendarDays, format } from "date-fns";
import type { Availability, PublicationItem, Task, TimeWindow } from "@/lib/types";

export function calendarDaysUntil(date: string, now: number) {
  return differenceInCalendarDays(
    new Date(date + "T12:00:00"),
    new Date(now),
  );
}

export function comingDays(now: number, count = 7) {
  return Array.from({ length: count }, (_, index) =>
    format(addDays(new Date(now), index), "yyyy-MM-dd"),
  );
}

export function myOpenTasks(tasks: Task[], currentId: string, today: string) {
  const mine = tasks.filter(
    (task) => task.assigneeId === currentId && task.status !== "DONE",
  );
  const horizon = format(addDays(new Date(today + "T12:00:00"), 7), "yyyy-MM-dd");
  const late = mine.filter((task) => !!task.dueDate && task.dueDate < today);
  const lateIds = new Set(late.map((task) => task.id));
  const upcoming = mine.filter(
    (task) =>
      !lateIds.has(task.id) &&
      (!task.dueDate || (task.dueDate >= today && task.dueDate <= horizon)),
  );
  return { late, upcoming };
}

export type PublicationActionKind =
  | "validate"
  | "continue"
  | "schedule"
  | "publish";

export function publicationActions(
  publications: PublicationItem[],
  currentId: string,
  isAdmin: boolean,
  today: string,
) {
  const actions: {
    publication: PublicationItem;
    kind: PublicationActionKind;
  }[] = [];
  for (const publication of publications) {
    if (publication.status === "PUBLISHED" || publication.status === "CANCELED")
      continue;
    const owner = publication.ownerId === currentId;
    if (isAdmin && publication.status === "REVIEW") {
      actions.push({ publication, kind: "validate" });
      continue;
    }
    if (!owner) continue;
    if (publication.status === "DRAFT" || publication.status === "PREPARING")
      actions.push({ publication, kind: "continue" });
    else if (publication.status === "VALIDATED")
      actions.push({ publication, kind: "schedule" });
    else if (
      publication.status === "SCHEDULED" &&
      publication.publishDate &&
      publication.publishDate <= today
    )
      actions.push({ publication, kind: "publish" });
  }
  const order: PublicationActionKind[] = [
    "validate",
    "publish",
    "continue",
    "schedule",
  ];
  return actions.sort(
    (a, b) =>
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      (a.publication.publishDate || "9999").localeCompare(
        b.publication.publishDate || "9999",
      ),
  );
}

export function availabilityGaps(
  memberId: string,
  dates: string[],
  availability: Availability[],
  windows: TimeWindow[],
) {
  return dates.filter(
    (date) =>
      !availability.some(
        (entry) => entry.memberId === memberId && entry.date === date,
      ) &&
      !windows.some(
        (entry) => entry.memberId === memberId && entry.date === date,
      ),
  );
}
