import {
  BadgeCheck,
  CalendarClock,
  Check,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clapperboard,
  Eye,
  FilePen,
  Hourglass,
  Lightbulb,
  Mic,
  Minus,
  Pencil,
  PenLine,
  Radio,
  Rocket,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  availStatuses,
  publicationStatuses,
  statuses,
} from "@/lib/types";

export type Tone =
  | "neutral"
  | "info"
  | "warning"
  | "success"
  | "danger"
  | "brand";

export type StatusGroup =
  | "emission"
  | "publication"
  | "availability"
  | "validation";

export type StatusEntry = {
  label: string;
  tone: Tone;
  badge: string;
  surface: string;
  icon: LucideIcon;
};

const toneClass: Record<Tone, { badge: string; surface: string }> = {
  neutral: {
    badge: "border-border bg-muted/60 text-foreground",
    surface: "border-border bg-muted/50 text-foreground",
  },
  info: {
    badge: "border-info/35 bg-info/15 text-info",
    surface: "border-info/40 bg-info/20 text-info",
  },
  warning: {
    badge: "border-warning/40 bg-warning/15 text-warning",
    surface: "border-warning/45 bg-warning/20 text-warning",
  },
  success: {
    badge: "border-success/35 bg-success/15 text-success",
    surface: "border-success/40 bg-success/20 text-success",
  },
  danger: {
    badge: "border-destructive/40 bg-destructive/15 text-destructive",
    surface: "border-destructive/45 bg-destructive/20 text-destructive",
  },
  // Le rose de marque sert de texte : un aplat teinté ferait passer le contraste sous 4,5:1.
  brand: {
    badge: "border-primary/45 bg-background text-primary",
    surface: "border-primary/50 bg-background text-primary",
  },
};

function withTone(label: string, tone: Tone, icon: LucideIcon): StatusEntry {
  return { label, tone, icon, ...toneClass[tone] };
}

export const emissionStatus = {
  IDEA: withTone(statuses.IDEA, "neutral", Lightbulb),
  PREP: withTone(statuses.PREP, "warning", PenLine),
  READY: withTone(statuses.READY, "success", CircleCheck),
  RECORDED: withTone(statuses.RECORDED, "brand", Mic),
  PUBLISHED: withTone(statuses.PUBLISHED, "info", Radio),
} as const;

export const publicationStatus = {
  DRAFT: withTone(publicationStatuses.DRAFT, "neutral", FilePen),
  PREPARING: withTone(publicationStatuses.PREPARING, "info", Clapperboard),
  REVIEW: withTone(publicationStatuses.REVIEW, "warning", Eye),
  VALIDATED: withTone(publicationStatuses.VALIDATED, "success", BadgeCheck),
  SCHEDULED: withTone(publicationStatuses.SCHEDULED, "brand", CalendarClock),
  PUBLISHED: withTone(publicationStatuses.PUBLISHED, "info", Rocket),
  CANCELED: withTone(publicationStatuses.CANCELED, "danger", CircleX),
} as const;

export const availabilityStatus = {
  YES: withTone(availStatuses.YES, "success", Check),
  MAYBE: withTone(availStatuses.MAYBE, "warning", CircleDashed),
  NO: withTone(availStatuses.NO, "danger", X),
} as const;

export const validationStatus = {
  VALIDATED: withTone("Fil conducteur validé", "success", ShieldCheck),
  PENDING: withTone("En attente de validation", "warning", Hourglass),
} as const;

/** Icônes des pastilles de disponibilité, y compris les états hors cycle. */
export const availabilityMarkIcon: Record<string, LucideIcon> = {
  YES: Check,
  MAYBE: CircleDashed,
  NO: X,
  ABSENT: Minus,
  CUSTOM: Pencil,
};

const groups = {
  emission: emissionStatus,
  publication: publicationStatus,
  availability: availabilityStatus,
  validation: validationStatus,
} as const;

export function statusEntry(group: StatusGroup, status: string): StatusEntry {
  const table = groups[group] as Record<string, StatusEntry>;
  return table[status] ?? withTone(status, "neutral", Minus);
}

export function statusClass(
  group: StatusGroup,
  status: string,
  part: "badge" | "surface" = "badge",
) {
  return statusEntry(group, status)[part];
}

/** Bouton destructif : encre danger, distincte du bouton principal rose. */
export const destructiveButtonClass =
  "border border-destructive/35 bg-destructive/15 text-destructive hover:bg-destructive/25";
