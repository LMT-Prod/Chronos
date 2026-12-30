"use client";
import { use, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CircleHelp, Radio } from "lucide-react";
import { api, isAuthFailure } from "@/lib/client";
import { createActionLock, resourceOf } from "@/lib/action-lock";
import { overdue } from "@/lib/dashboard-utils";
import { createRefreshLoop } from "@/lib/refresh-loop";
import {
  applyLoadError,
  interpretSession,
  type SessionResponse,
} from "@/lib/session-load";
import { applyMutation, membersInBootstrapOrder } from "@/lib/state-patch";
import {
  tabFromParam,
  tabMeta,
  teamHref,
  teamSectionFromParam,
  type TabId,
} from "@/lib/navigation";
import type { AccessState, AuthState, State, Member } from "@/lib/types";
import { Header, type NavBadge } from "@/components/dashboard/header";
import { HelpDialog } from "@/components/dashboard/help-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { Overview } from "@/components/dashboard/overview";
import { AuthScreen } from "@/components/dashboard/auth-screen";
import { Button } from "@/components/ui/button";
import { TabSkeleton } from "@/components/dashboard/tab-skeleton";
import { hideFromDashboard } from "@/lib/deferred-delete";
import { useUndoDelete } from "@/components/dashboard/use-undo-delete";
import { NeuralFlashBackground } from "@/components/backgrounds/neural-flash";

const Availability = dynamic(
  () =>
    import("@/components/dashboard/availability").then((mod) => mod.Availability),
  {
    ssr: false,
    loading: () => <TabSkeleton label="Chargement des disponibilités…" />,
  },
);
const Emissions = dynamic(
  () => import("@/components/dashboard/emissions").then((mod) => mod.Emissions),
  {
    ssr: false,
    loading: () => <TabSkeleton label="Chargement des émissions…" />,
  },
);
const Publications = dynamic(
  () =>
    import("@/components/dashboard/publications").then((mod) => mod.Publications),
  {
    ssr: false,
    loading: () => <TabSkeleton label="Chargement des publications…" />,
  },
);
const Team = dynamic(
  () => import("@/components/dashboard/team").then((mod) => mod.Team),
  {
    ssr: false,
    loading: () => <TabSkeleton label="Chargement de l’équipe…" />,
  },
);
const Reminders = dynamic(
  () => import("@/components/dashboard/reminders").then((mod) => mod.Reminders),
  {
    ssr: false,
    loading: () => <TabSkeleton label="Chargement des rappels…" />,
  },
);

class StaleLoad extends Error {
  constructor() {
    super("stale");
    this.name = "StaleLoad";
  }
}
export default function Home({
  searchParams,
}: {
  searchParams: Promise<{
    onglet?: string | string[];
    section?: string | string[];
    vue?: string | string[];
    publication?: string | string[];
    semaine?: string | string[];
    taches?: string | string[];
    emission?: string | string[];
  }>;
}) {
  const router = useRouter();
  const query = use(searchParams);
  const tabId = tabFromParam(query.onglet);
  const rawSection = Array.isArray(query.section) ? query.section[0] : query.section;
  const publicationView = Array.isArray(query.vue) ? query.vue[0] : query.vue;
  const availabilityWeek = Array.isArray(query.semaine)
    ? query.semaine[0]
    : query.semaine;
  const openPublication = Array.isArray(query.publication)
    ? query.publication[0]
    : query.publication;
  const taskFilter = Array.isArray(query.taches) ? query.taches[0] : query.taches;
  const openEmission = Array.isArray(query.emission)
    ? query.emission[0]
    : query.emission;
  const [state, setState] = useState<State | null>(null);
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  const [access, setAccess] = useState<AccessState | null>(null);
  const [accessAt, setAccessAt] = useState<number | null>(null);
  const [accessError, setAccessError] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const lock = useRef(createActionLock());
  const stateRef = useRef<State | null>(null);
  const hasData = useRef(false);
  const requestId = useRef(0);
  const busy = (resource: string) => pending.has(resource);
  const syncPending = () => setPending(lock.current.snapshot());
  const remember = useCallback((next: State | null) => {
    stateRef.current = next;
    hasData.current = next !== null;
    setState(next);
  }, []);
  const patchState = useCallback((recipe: (current: State) => State) => {
    setState((current) => {
      if (!current) return current;
      const next = recipe(current);
      stateRef.current = next;
      return next;
    });
  }, []);
  const reportLoadError = useCallback((e: unknown) => {
    if (e instanceof StaleLoad) return;
    setLoading(false);
    const outcome = applyLoadError(stateRef.current, e);
    stateRef.current = outcome.state;
    hasData.current = outcome.state !== null;
    setState(outcome.state);
    setError(outcome.error);
  }, []);
  const load = useCallback(async () => {
    const id = ++requestId.current;
    const session = await api<SessionResponse>("session");
    if (id !== requestId.current) throw new StaleLoad();
    const next = interpretSession(session);
    setAuth(next.auth);
    remember(next.state);
    setError("");
    setLoading(false);
  }, [remember]);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (!active) return;
      load().catch((e) => {
        if (active) reportLoadError(e);
      });
    };
    refresh();
    const stop = createRefreshLoop({
      refresh,
      isHidden: () => document.hidden,
      onVisibility: (listener) => {
        document.addEventListener("visibilitychange", listener);
        return () => document.removeEventListener("visibilitychange", listener);
      },
      setInterval: (fn, ms) => window.setInterval(fn, ms),
      clearInterval: (handle) => window.clearInterval(handle as number),
    });
    return () => {
      active = false;
      stop();
    };
  }, [load, reportLoadError]);
  const currentMember = state?.members.find(
    (member) => member.id === state.currentMemberId,
  );
  const isAdmin = currentMember?.role === "ADMIN";
  const refreshAccess = useCallback(async () => {
    try {
      const data = await api<AccessState>("access");
      setAccess(data);
      setAccessAt(Date.now());
      setAccessError("");
    } catch (e) {
      setAccessError(
        e instanceof Error ? e.message : "Impossible de charger les accès.",
      );
    }
  }, []);
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    api<AccessState>("access")
      .then((data) => {
        if (!active) return;
        setAccess(data);
        setAccessAt(Date.now());
        setAccessError("");
      })
      .catch((e) => {
        if (!active) return;
        setAccessError(
          e instanceof Error ? e.message : "Impossible de charger les accès.",
        );
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);
  useEffect(() => {
    if (state && !isAdmin && rawSection === "acces")
      router.replace(teamHref("membres"), { scroll: false });
  }, [state, isAdmin, rawSection, router]);
  async function logout() {
    try {
      await api("auth/logout", "POST");
      requestId.current += 1;
      remember(null);
      setError("");
      setAuth((a) => (a ? { ...a, user: null } : null));
      toast.success("Vous êtes déconnecté.");
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  const undo = useUndoDelete({
    applyDelete: (path, response) => {
      requestId.current += 1;
      patchState((current) => applyMutation(current, path, "DELETE", response));
    },
  });
  const mutate = async (
    path: string,
    method: string,
    data?: unknown,
    notice?: string,
    onError?: (message: string) => void,
  ) => {
    if (!lock.current.tryAcquire(path)) return false;
    syncPending();
    try {
      const response = await api(path, method, data);
      requestId.current += 1;
      toast.success(
        notice ??
          (method === "DELETE"
            ? "Suppression effectuée."
            : "Modifications enregistrées."),
      );
      if (resourceOf(path) === "access") {
        try {
          const members = await api<Member[]>("members");
          patchState((current) => ({
            ...current,
            members: membersInBootstrapOrder(members),
          }));
        } catch (error) {
          reportLoadError(error);
          if (!(error instanceof StaleLoad) && !isAuthFailure(error))
            toast.error(
              "Modification enregistrée, mais la liste des membres n’a pas pu être rechargée.",
            );
        }
        await refreshAccess();
      } else {
        patchState((current) => applyMutation(current, path, method, response));
      }
      return true;
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Une erreur est survenue.";
      onError?.(message);
      toast.error(message);
      return false;
    } finally {
      lock.current.release(path);
      syncPending();
    }
  };
  async function retry() {
    setRetrying(true);
    try {
      await load();
    } catch (e) {
      reportLoadError(e);
    } finally {
      setRetrying(false);
    }
  }
  if (loading)
    return (
      <>
        <NeuralFlashBackground />
        <main
          className="flex min-h-dvh flex-col items-center justify-center gap-4 text-muted-foreground"
          aria-busy="true"
        >
          <Radio
            size={36}
            className="animate-pulse text-primary"
            aria-hidden="true"
          />
          <h1 className="text-2xl font-semibold text-foreground">
            Chronos By LMT Media
          </h1>
          <p role="status" aria-live="polite">
            Tout se prépare…
          </p>
        </main>
      </>
    );
  if (!state)
    return (
      <>
        <NeuralFlashBackground />
        <AuthScreen
          auth={auth}
          error={error}
          onRefresh={() => void retry()}
          onLogout={logout}
        />
      </>
    );
  const currentId = state.currentMemberId;
  const visible = hideFromDashboard(state, undo.hidden);
  const props = {
    state: visible,
    currentId,
    mutate,
    undoDelete: undo.request,
    busy,
  };
  const accessCount = access?.requests.length ?? 0;
  const lateCount = visible.tasks.filter(overdue).length;
  const reviewCount = state.publications.filter(
    (item) => item.status === "REVIEW",
  ).length;
  const badges: Partial<Record<TabId, NavBadge>> = {};
  if (lateCount > 0)
    badges.apercu = {
      count: lateCount,
      label: lateCount > 1 ? "tâches en retard" : "tâche en retard",
    };
  if (isAdmin && accessCount > 0)
    badges.equipe = {
      count: accessCount,
      label:
        accessCount > 1
          ? "demandes d’accès en attente"
          : "demande d’accès en attente",
    };
  if (reviewCount > 0)
    badges.publications = {
      count: reviewCount,
      label:
        reviewCount > 1 ? "publications à valider" : "publication à valider",
    };
  return (
    <>
      <NeuralFlashBackground />
      <Header
        tab={tabId}
        badges={badges}
        member={state.members.find((m) => m.id === currentId)}
        onLogout={logout}
      />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />
      <div className="pb-24 md:pb-0">
      <main className="mx-auto min-h-[calc(100dvh-8rem)] max-w-7xl px-4 py-6 md:px-6 md:py-10">
        {error && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
          >
            <p className="min-w-0 flex-1">
              <strong className="font-semibold">Connexion perdue.</strong>{" "}
              {error} Les données à l’écran sont conservées.
            </p>
            <Button
              variant="outline"
              onClick={() => void retry()}
              disabled={retrying}
            >
              {retrying ? "Nouvelle tentative…" : "Réessayer"}
            </Button>
          </div>
        )}
        <PageHeader
          as="h1"
          title={
            <>
              {tabMeta[tabId].label}
              <span className="flex h-6 items-center gap-1" aria-hidden="true">
                {[8, 18, 24, 14, 8].map((height, i) => (
                  <i
                    key={i}
                    className="w-0.5 animate-wave rounded-full bg-primary motion-reduce:animate-none"
                    style={{ height, animationDelay: `${i * 0.2}s` }}
                  />
                ))}
              </span>
            </>
          }
          action={
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-2 text-xs tracking-widest text-muted-foreground md:flex">
                <i
                  className="size-1.5 rounded-full bg-primary"
                  aria-hidden="true"
                />{" "}
                L’ESPACE
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHelpOpen(true)}
                aria-label="Ouvrir l’aide"
              >
                <CircleHelp size={16} aria-hidden="true" />
                <span className="hidden sm:inline">Aide</span>
              </Button>
            </div>
          }
        />
        {tabId === "apercu" && (
          <Overview
            {...props}
            taskFilter={taskFilter}
            accessRequests={
              isAdmin ? (access?.requests ?? (accessError ? [] : null)) : null
            }
          />
        )}
        {tabId === "disponibilites" && (
          <Availability
            {...props}
            view={publicationView}
            week={availabilityWeek}
          />
        )}
        {tabId === "emissions" && (
          <Emissions {...props} emissionId={openEmission ?? ""} />
        )}
        {tabId === "equipe" && (
          <Team
            {...props}
            section={teamSectionFromParam(rawSection, !!isAdmin)}
            pendingCount={isAdmin ? accessCount : 0}
            access={isAdmin ? access : null}
            accessAt={isAdmin ? accessAt : null}
            accessError={isAdmin ? accessError : ""}
            refreshAccess={refreshAccess}
          />
        )}
        {tabId === "rappels" && <Reminders {...props} />}
        {tabId === "publications" && (
          <Publications
            {...props}
            view={publicationView}
            publicationId={openPublication}
          />
        )}
      </main>
      <footer className="mx-auto flex max-w-7xl flex-col justify-between gap-2 border-t px-4 py-6 text-xs text-muted-foreground sm:flex-row md:px-6">
        <span>
          Chronos By LMT Media par Zeimacode{" "}
          <span className="mx-2 text-primary" aria-hidden="true">
            ●
          </span>
        </span>
        <span>Connexion Discord · Accès validé par l’équipe</span>
      </footer>
      </div>
    </>
  );
}
