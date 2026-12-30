import type {
  Member,
  Emission,
  Task,
  Sequence,
  Doc,
  Availability,
  TimeWindow,
  Publication,
  PublicationMedia,
  PublicationComment,
} from "@prisma/client";
export type {
  Member,
  Task,
  Sequence,
  Doc,
  Availability,
  TimeWindow,
  Publication,
  PublicationMedia,
  PublicationComment,
};
export type Episode = Emission & {
  tasks: Task[];
  sequences: Sequence[];
  docs: Doc[];
};
export type PublicationItem = Publication & {
  media: PublicationMedia[];
  comments: PublicationComment[];
};
export type State = {
  currentMemberId: string;
  timeWindows: TimeWindow[];
  members: Member[];
  emissions: Episode[];
  tasks: Task[];
  availability: Availability[];
  settings: Record<string, string>;
  commonDocs: Doc[];
  publications: PublicationItem[];
};
export const statuses = {
  IDEA: "Idée",
  PREP: "En prépa",
  READY: "Prête",
  RECORDED: "Enregistrée",
  PUBLISHED: "Publiée",
};
export const categories = {
  WRITE: "À écrire",
  PREP: "À préparer",
  PRODUCE: "À produire",
};
export const taskStatuses = {
  TODO: "À faire",
  DOING: "En cours",
  DONE: "Fait",
};
export const slots = { MATIN: "Matin", APRES_MIDI: "Après-midi", SOIR: "Soir" };
export const availStatuses = {
  YES: "Dispo",
  MAYBE: "Peut-être",
  NO: "Indispo",
};
export const docTypes = {
  LINK: "Lien",
  DOC: "Doc",
  BRIEF: "Brief",
  ASSET: "Asset",
};
export const publicationStatuses = {
  DRAFT: "Brouillon",
  PREPARING: "En préparation",
  REVIEW: "En attente de validation",
  VALIDATED: "Validée",
  SCHEDULED: "Programmée",
  PUBLISHED: "Publiée",
  CANCELED: "Annulée",
};
export const networks = {
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  FACEBOOK: "Facebook",
  X: "X",
  LINKEDIN: "LinkedIn",
  DISCORD: "Discord",
  OTHER: "Autre",
};
export const mediaKinds = {
  IMAGE: "Image",
  VIDEO: "Vidéo",
  THUMBNAIL: "Miniature",
  LINK: "Lien",
};
export type Mutate = (
  path: string,
  method: string,
  data?: unknown,
  notice?: string,
  onError?: (message: string) => void,
) => Promise<boolean>;

/** Vrai pendant qu’une écriture de cette ressource est en cours. */
export type Busy = (resource: string) => boolean;

export type AuthState = {
  configured: boolean;
  needsAdminSetup: boolean;
  user: {
    id: string;
    name: string;
    avatar: string | null;
    status: string;
    discordId: string;
    memberId: string | null;
    role?: string;
    active?: boolean;
  } | null;
};
export type AccessState = {
  requests: {
    id: string;
    name: string;
    discordId: string;
    avatar: string | null;
    createdAt: string;
  }[];
  events: {
    id: string;
    action: string;
    createdAt: string;
    user: { name: string; discordId: string };
  }[];
  sessions: {
    userId: string;
    lastSeenAt: string;
    user: { name: string; memberId: string | null };
  }[];
};
