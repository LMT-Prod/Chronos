import { z } from "zod";
import type { Member, TimeWindow } from "./types";
import { threshold } from "./dashboard-utils";

export type AvailStatus = "YES" | "MAYBE" | "NO";
export type Presence = AvailStatus | "ABSENT";
export type PresetId = "MATIN" | "APRES_MIDI" | "SOIR" | "JOURNEE";
export const timeWindowSchema = z
  .object({
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(
        (s) =>
          !Number.isNaN(Date.parse(s)) &&
          new Date(s).toISOString().slice(0, 10) === s,
        "Date invalide",
      ),
    startMinute: z.number().int().min(0).max(1425).multipleOf(15),
    endMinute: z.number().int().min(15).max(1440).multipleOf(15),
    status: z.enum(["YES", "MAYBE", "NO"]).default("YES"),
  })
  .refine(
    (s) => s.endMinute > s.startMinute,
    "La fin doit être après le début.",
  );
export const minuteLabel = (m: number) =>
  `${Math.floor(m / 60)
    .toString()
    .padStart(2, "0")}:${(m % 60).toString().padStart(2, "0")}`;
export const parseTime = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};
export const snapMinute = (m: number) => Math.round(m / 15) * 15;
export function moveWindow(start: number, end: number, delta: number) {
  const duration = end - start;
  const next = Math.min(
    1440 - duration,
    Math.max(0, snapMinute(start + delta)),
  );
  return { startMinute: next, endMinute: next + duration };
}
export function nudgeTimeWindow(
  slot: { date: string; startMinute: number; endMinute: number },
  days: string[],
  key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight",
  shift: boolean,
) {
  if (key === "ArrowUp" || key === "ArrowDown") {
    const delta = key === "ArrowUp" ? -15 : 15;
    const range = shift
      ? resizeWindow(
          slot.startMinute,
          slot.endMinute,
          delta,
          key === "ArrowUp" ? "start" : "end",
        )
      : moveWindow(slot.startMinute, slot.endMinute, delta);
    if (
      range.startMinute === slot.startMinute &&
      range.endMinute === slot.endMinute
    )
      return null;
    return { date: slot.date, ...range };
  }
  const index = days.indexOf(slot.date);
  const next = index + (key === "ArrowRight" ? 1 : -1);
  if (index < 0 || next < 0 || next >= days.length) return null;
  return {
    date: days[next],
    startMinute: slot.startMinute,
    endMinute: slot.endMinute,
  };
}
export function resizeWindow(
  start: number,
  end: number,
  delta: number,
  edge: "start" | "end",
) {
  return edge === "start"
    ? {
        startMinute: Math.min(end - 15, Math.max(0, snapMinute(start + delta))),
        endMinute: end,
      }
    : {
        startMinute: start,
        endMinute: Math.max(
          start + 15,
          Math.min(1440, snapMinute(end + delta)),
        ),
      };
}
export function commonWindows(members: Member[], windows: TimeWindow[]) {
  const active = new Set(members.filter((m) => m.active).map((m) => m.id));
  const min = threshold(active.size);
  const dates = [...new Set(windows.map((w) => w.date))].sort();
  const result: {
    date: string;
    startMinute: number;
    endMinute: number;
    count: number;
  }[] = [];
  for (const date of dates) {
    const daily = windows.filter(
      (w) => w.date === date && w.status === "YES" && active.has(w.memberId),
    );
    for (let m = 0; m < 1440; m += 15) {
      const count = new Set(
        daily
          .filter((w) => w.startMinute <= m && w.endMinute >= m + 15)
          .map((w) => w.memberId),
      ).size;
      if (count < min) continue;
      const last = result.at(-1);
      if (
        last &&
        last.date === date &&
        last.endMinute === m &&
        last.count === count
      )
        last.endMinute = m + 15;
      else result.push({ date, startMinute: m, endMinute: m + 15, count });
    }
  }
  return result;
}

// Périodes locales : matin avant midi, après-midi jusqu’à 18 h, puis soir.
export const slotBounds = {
  MATIN: [0, 720],
  APRES_MIDI: [720, 1080],
  SOIR: [1080, 1440],
} as const;

export function windowsForSlot(
  windows: TimeWindow[],
  memberId: string,
  date: string,
  slot: keyof typeof slotBounds,
) {
  const [start, end] = slotBounds[slot];
  return windows
    .filter(
      (w) =>
        w.memberId === memberId &&
        w.date === date &&
        w.startMinute < end &&
        w.endMinute > start,
    )
    .map((w) => ({
      ...w,
      startMinute: Math.max(start, w.startMinute),
      endMinute: Math.min(end, w.endMinute),
    }))
    .sort((a, b) => a.startMinute - b.startMinute);
}

export const presets: Record<
  PresetId,
  { label: string; startMinute: number; endMinute: number }
> = {
  MATIN: { label: "Matin", startMinute: 0, endMinute: 720 },
  APRES_MIDI: { label: "Après-midi", startMinute: 720, endMinute: 1080 },
  SOIR: { label: "Soir", startMinute: 1080, endMinute: 1440 },
  JOURNEE: { label: "Journée", startMinute: 0, endMinute: 1440 },
};

export const teamRanges = ["MATIN", "APRES_MIDI", "SOIR"] as const;

export type WindowSlice = {
  id: string;
  memberId: string;
  date: string;
  startMinute: number;
  endMinute: number;
  status: string;
};

export type SlotSlice = {
  memberId: string;
  date: string;
  slot: string;
  status: string;
};

export type WindowPlan = {
  create: {
    date: string;
    startMinute: number;
    endMinute: number;
    status: AvailStatus;
  }[];
  update: { id: string; status: AvailStatus }[];
  delete: string[];
  blocked?: string;
  needsReplace?: boolean;
};

const emptyPlan = (): WindowPlan => ({ create: [], update: [], delete: [] });

export function rangesOverlap(
  start: number,
  end: number,
  otherStart: number,
  otherEnd: number,
) {
  return start < otherEnd && end > otherStart;
}

export function asAvailStatus(status: string): AvailStatus {
  return status === "MAYBE" || status === "NO" ? status : "YES";
}

/** Cycle visible : vide → Dispo → Peut-être → Indispo → vide. */
export function nextPresetStatus(
  current: Presence | "CUSTOM",
): AvailStatus | "CLEAR" {
  if (current === "ABSENT" || current === "CUSTOM") return "YES";
  if (current === "YES") return "MAYBE";
  if (current === "MAYBE") return "NO";
  return "CLEAR";
}

export function planningKeyCommand(
  key: string,
): "edit" | "delete" | "nudge" | null {
  if (key === "Enter" || key === " ") return "edit";
  if (key === "Delete" || key === "Backspace") return "delete";
  if (
    key === "ArrowUp" ||
    key === "ArrowDown" ||
    key === "ArrowLeft" ||
    key === "ArrowRight"
  )
    return "nudge";
  return null;
}

export function presetCoverage(
  windows: WindowSlice[],
  memberId: string,
  date: string,
  preset: PresetId,
): Presence | "CUSTOM" {
  const { startMinute, endMinute } = presets[preset];
  const overlapping = windows.filter(
    (window) =>
      window.memberId === memberId &&
      window.date === date &&
      rangesOverlap(
        window.startMinute,
        window.endMinute,
        startMinute,
        endMinute,
      ),
  );
  if (!overlapping.length) return "ABSENT";
  if (
    overlapping.length === 1 &&
    overlapping[0].startMinute === startMinute &&
    overlapping[0].endMinute === endMinute
  )
    return asAvailStatus(overlapping[0].status);
  return "CUSTOM";
}

export function presetPlan(
  windows: WindowSlice[],
  memberId: string,
  date: string,
  preset: PresetId,
  replaceDay = false,
): WindowPlan {
  const { startMinute, endMinute } = presets[preset];
  const mine = windows.filter(
    (window) => window.memberId === memberId && window.date === date,
  );
  const overlapping = mine.filter((window) =>
    rangesOverlap(window.startMinute, window.endMinute, startMinute, endMinute),
  );
  if (!overlapping.length)
    return {
      ...emptyPlan(),
      create: [{ date, startMinute, endMinute, status: "YES" }],
    };
  const exact =
    overlapping.length === 1 &&
    overlapping[0].startMinute === startMinute &&
    overlapping[0].endMinute === endMinute
      ? overlapping[0]
      : null;
  if (exact) {
    const next = nextPresetStatus(asAvailStatus(exact.status));
    if (next === "CLEAR") return { ...emptyPlan(), delete: [exact.id] };
    return { ...emptyPlan(), update: [{ id: exact.id, status: next }] };
  }
  if (preset === "JOURNEE" && replaceDay)
    return {
      create: [{ date, startMinute, endMinute, status: "YES" }],
      update: [],
      delete: mine.map((window) => window.id),
    };
  if (preset === "JOURNEE")
    return {
      ...emptyPlan(),
      blocked: "Des plages précises occupent déjà cette journée.",
      needsReplace: true,
    };
  return {
    ...emptyPlan(),
    blocked:
      "Une plage précise couvre déjà ce moment. Ouvrez le planning horaire pour l’ajuster.",
  };
}

/** Pose « Dispo » sur une tranche, sans faire le cycle Peut-être / Indispo. */
export function declarePreset(
  windows: WindowSlice[],
  memberId: string,
  date: string,
  preset: PresetId,
): WindowPlan {
  const coverage = presetCoverage(windows, memberId, date, preset);
  if (coverage === "YES") return emptyPlan();
  if (coverage === "CUSTOM")
    return {
      ...emptyPlan(),
      blocked:
        "Une plage précise couvre déjà ce moment. Ouvrez le planning horaire pour l’ajuster.",
    };
  if (coverage === "ABSENT") {
    const { startMinute, endMinute } = presets[preset];
    return {
      ...emptyPlan(),
      create: [{ date, startMinute, endMinute, status: "YES" }],
    };
  }
  const { startMinute, endMinute } = presets[preset];
  const exact = windows.find(
    (window) =>
      window.memberId === memberId &&
      window.date === date &&
      window.startMinute === startMinute &&
      window.endMinute === endMinute,
  );
  if (!exact) return emptyPlan();
  return { ...emptyPlan(), update: [{ id: exact.id, status: "YES" }] };
}

export function copyWeekPlan(
  windows: WindowSlice[],
  memberId: string,
  sourceDates: string[],
  targetDates: string[],
) {
  const mine = windows.filter((window) => window.memberId === memberId);
  const create: WindowPlan["create"] = [];
  let skipped = 0;
  sourceDates.forEach((sourceDate, index) => {
    const targetDate = targetDates[index];
    if (!targetDate) return;
    const occupied = mine.filter((window) => window.date === targetDate);
    const planned: { startMinute: number; endMinute: number }[] = [];
    for (const window of mine.filter((item) => item.date === sourceDate)) {
      const candidate = {
        date: targetDate,
        startMinute: window.startMinute,
        endMinute: window.endMinute,
        status: asAvailStatus(window.status),
      };
      const clash = [...occupied, ...planned].some((item) =>
        rangesOverlap(
          item.startMinute,
          item.endMinute,
          candidate.startMinute,
          candidate.endMinute,
        ),
      );
      if (clash) {
        skipped += 1;
        continue;
      }
      planned.push(candidate);
      create.push(candidate);
    }
  });
  return { create, copied: create.length, skipped };
}

export function presenceInRange(
  windows: WindowSlice[],
  legacy: SlotSlice[],
  memberId: string,
  date: string,
  slot: keyof typeof slotBounds,
): Presence {
  const [start, end] = slotBounds[slot];
  const overlapping = windows.filter(
    (window) =>
      window.memberId === memberId &&
      window.date === date &&
      rangesOverlap(window.startMinute, window.endMinute, start, end),
  );
  if (overlapping.length) {
    if (overlapping.some((window) => window.status === "YES")) return "YES";
    if (overlapping.some((window) => window.status === "MAYBE")) return "MAYBE";
    return "NO";
  }
  const previous = legacy.find(
    (entry) =>
      entry.memberId === memberId && entry.date === date && entry.slot === slot,
  );
  if (
    previous?.status === "YES" ||
    previous?.status === "MAYBE" ||
    previous?.status === "NO"
  )
    return previous.status;
  return "ABSENT";
}

export function teamCell(
  members: Member[],
  windows: WindowSlice[],
  legacy: SlotSlice[],
  date: string,
  slot: keyof typeof slotBounds,
) {
  const people = members
    .filter((member) => member.active)
    .map((member) => ({
      memberId: member.id,
      name: member.name,
      status: presenceInRange(windows, legacy, member.id, date, slot),
    }));
  return {
    yes: people.filter((person) => person.status === "YES").length,
    maybe: people.filter((person) => person.status === "MAYBE").length,
    no: people.filter((person) => person.status === "NO").length,
    absent: people.filter((person) => person.status === "ABSENT").length,
    people,
  };
}

/** 0 personne, quelques dispos, seuil atteint, toute l’équipe. */
export function heatLevel(
  yes: number,
  total: number,
  minimum: number,
): 0 | 1 | 2 | 3 {
  if (yes <= 0 || total <= 0) return 0;
  if (yes >= total) return 3;
  if (yes >= minimum) return 2;
  return 1;
}

export const timeWindowBatchSchema = z
  .object({
    create: z.array(timeWindowSchema).max(128),
    update: z
      .array(
        z.object({
          id: z.string().min(1).max(64),
          status: z.enum(["YES", "MAYBE", "NO"]),
        }),
      )
      .max(128),
    delete: z.array(z.string().min(1).max(64)).max(128),
  })
  .refine(
    (value) =>
      value.create.length + value.update.length + value.delete.length > 0,
    "Aucune modification.",
  );
