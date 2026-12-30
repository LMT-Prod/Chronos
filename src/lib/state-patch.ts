import type {
  Doc,
  Episode,
  Member,
  PublicationComment,
  PublicationItem,
  Sequence,
  State,
  Task,
  TimeWindow,
} from "@/lib/types";

function replaceById<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((entry) => entry.id === item.id);
  if (index === -1) return [...items, item];
  const next = items.slice();
  next[index] = item;
  return next;
}

function removeById<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

function stamp(value: Date | string) {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function membersInBootstrapOrder<T extends { createdAt: Date | string }>(
  members: T[],
) {
  return [...members].sort((a, b) => stamp(a.createdAt) - stamp(b.createdAt));
}

function withTask(state: State, task: Task): State {
  return {
    ...state,
    tasks: replaceById(state.tasks, task),
    emissions: state.emissions.map((episode) => {
      const tasks = episode.tasks.filter((item) => item.id !== task.id);
      if (task.emissionId !== episode.id) return { ...episode, tasks };
      return { ...episode, tasks: [...tasks, task] };
    }),
  };
}

function withoutTask(state: State, id: string): State {
  return {
    ...state,
    tasks: removeById(state.tasks, id),
    emissions: state.emissions.map((episode) => ({
      ...episode,
      tasks: removeById(episode.tasks, id),
    })),
  };
}

function withSequence(state: State, sequence: Sequence): State {
  return {
    ...state,
    emissions: state.emissions.map((episode) => {
      const sequences = episode.sequences.filter((item) => item.id !== sequence.id);
      if (episode.id !== sequence.emissionId) return { ...episode, sequences };
      return {
        ...episode,
        sequences: [...sequences, sequence].sort((a, b) => a.order - b.order),
      };
    }),
  };
}

function withoutSequence(state: State, id: string): State {
  return {
    ...state,
    emissions: state.emissions.map((episode) => ({
      ...episode,
      sequences: removeById(episode.sequences, id),
    })),
  };
}

function withDoc(state: State, doc: Doc): State {
  const commonDocs = state.commonDocs.filter((item) => item.id !== doc.id);
  const cleared = state.emissions.map((episode) => ({
    ...episode,
    docs: episode.docs.filter((item) => item.id !== doc.id),
  }));
  if (!doc.emissionId) return { ...state, commonDocs: [...commonDocs, doc], emissions: cleared };
  return {
    ...state,
    commonDocs,
    emissions: cleared.map((episode) =>
      episode.id === doc.emissionId
        ? { ...episode, docs: [...episode.docs, doc] }
        : episode,
    ),
  };
}

function withoutDoc(state: State, id: string): State {
  return {
    ...state,
    commonDocs: removeById(state.commonDocs, id),
    emissions: state.emissions.map((episode) => ({
      ...episode,
      docs: removeById(episode.docs, id),
    })),
  };
}

function withEmission(state: State, raw: Episode & { notifications?: unknown }): State {
  const fields = { ...raw };
  delete fields.notifications;
  const existing = state.emissions.find((episode) => episode.id === fields.id);
  if (!existing) {
    const created: Episode = {
      ...fields,
      tasks: fields.tasks ?? [],
      sequences: fields.sequences ?? [],
      docs: fields.docs ?? [],
    };
    return { ...state, emissions: [created, ...state.emissions] };
  }
  return {
    ...state,
    emissions: state.emissions.map((episode) =>
      episode.id === fields.id
        ? {
            ...episode,
            ...fields,
            tasks: episode.tasks,
            sequences: episode.sequences,
            docs: episode.docs,
          }
        : episode,
    ),
  };
}

function withoutEmission(state: State, id: string): State {
  return {
    ...state,
    emissions: state.emissions.filter((episode) => episode.id !== id),
    tasks: state.tasks.filter((task) => task.emissionId !== id),
  };
}

function withComment(state: State, comment: PublicationComment): State {
  return {
    ...state,
    publications: state.publications.map((item) => {
      if (item.id !== comment.publicationId) return item;
      const comments = [
        ...item.comments.filter((entry) => entry.id !== comment.id),
        comment,
      ].sort((a, b) => stamp(a.createdAt) - stamp(b.createdAt));
      return { ...item, comments };
    }),
  };
}

function withoutComment(state: State, id: string): State {
  return {
    ...state,
    publications: state.publications.map((item) => ({
      ...item,
      comments: removeById(item.comments, id),
    })),
  };
}

function withoutMember(state: State, id: string): State {
  return {
    ...state,
    members: removeById(state.members, id),
    tasks: state.tasks.map((task) =>
      task.assigneeId === id ? { ...task, assigneeId: null } : task,
    ),
    emissions: state.emissions.map((episode) => ({
      ...episode,
      tasks: episode.tasks.map((task) =>
        task.assigneeId === id ? { ...task, assigneeId: null } : task,
      ),
    })),
    publications: state.publications.map((item) =>
      item.ownerId === id ? { ...item, ownerId: null } : item,
    ),
    timeWindows: state.timeWindows.filter((window) => window.memberId !== id),
    availability: state.availability.filter((entry) => entry.memberId !== id),
  };
}

/**
 * Applique la réponse d’une mutation au tableau déjà affiché.
 * Les autres collections gardent la même référence.
 */
export function applyMutation(
  state: State,
  path: string,
  method: string,
  response: unknown,
): State {
  const verb = method.toUpperCase();
  const parts = path.split("/").filter(Boolean);
  const head = parts[0];

  if (head === "tasks") {
    if (verb === "DELETE") return withoutTask(state, parts[1]);
    return withTask(state, response as Task);
  }
  if (head === "sequences" && parts[1] === "reorder") {
    const rows = response as Sequence[];
    if (!rows.length) return state;
    const emissionId = rows[0].emissionId;
    return {
      ...state,
      emissions: state.emissions.map((episode) =>
        episode.id === emissionId
          ? {
              ...episode,
              sequences: [...rows].sort((a, b) => a.order - b.order),
            }
          : episode,
      ),
    };
  }
  if (head === "sequences") {
    if (verb === "DELETE") return withoutSequence(state, parts[1]);
    return withSequence(state, response as Sequence);
  }
  if (head === "docs") {
    if (verb === "DELETE") return withoutDoc(state, parts[1]);
    return withDoc(state, response as Doc);
  }
  if (head === "emissions") {
    if (verb === "DELETE") return withoutEmission(state, parts[1]);
    return withEmission(state, response as Episode & { notifications?: unknown });
  }
  if (head === "publications" && parts[1] === "comments") {
    return withoutComment(state, parts[2]);
  }
  if (head === "publications" && parts[2] === "comments") {
    return withComment(state, response as PublicationComment);
  }
  if (head === "publications") {
    if (verb === "DELETE")
      return { ...state, publications: removeById(state.publications, parts[1]) };
    return {
      ...state,
      publications: replaceById(state.publications, response as PublicationItem),
    };
  }
  if (head === "time-windows" && parts[1] === "batch") {
    return { ...state, timeWindows: response as TimeWindow[] };
  }
  if (head === "time-windows") {
    if (verb === "DELETE")
      return { ...state, timeWindows: removeById(state.timeWindows, parts[1]) };
    return { ...state, timeWindows: replaceById(state.timeWindows, response as TimeWindow) };
  }
  if (head === "members") {
    if (verb === "DELETE") return withoutMember(state, parts[1]);
    return { ...state, members: replaceById(state.members, response as Member) };
  }
  if (head === "settings") {
    const settings = { ...state.settings };
    for (const row of response as { key: string; value: string }[])
      settings[row.key] = row.value;
    return { ...state, settings };
  }
  if (head === "availability") {
    const row = response as State["availability"][number];
    if (verb === "DELETE")
      return { ...state, availability: removeById(state.availability, row.id) };
    return { ...state, availability: replaceById(state.availability, row) };
  }
  throw new Error("Mutation non appliquée : " + verb + " " + path);
}
