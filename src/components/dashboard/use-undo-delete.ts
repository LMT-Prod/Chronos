"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/client";
import {
  createUndoDeletes,
  type DeleteJob,
} from "@/lib/deferred-delete";

export type UndoDelete = (input: DeleteJob & { message: string }) => void;

type Handlers = {
  applyDelete: (path: string, response: unknown) => void;
};

/**
 * Suppression différée : l’élément disparaît tout de suite, l’API part au bout
 * de 5 s. Annuler le restaure sans appel. Le délai est suspendu tant que le
 * pointeur ou le focus est dans le toast.
 * Au `pagehide`, les demandes encore en attente partent immédiatement
 * (`fetch` + `keepalive`). Si le navigateur abandonne quand même la requête,
 * l’élément réapparaît au prochain chargement.
 */
export function useUndoDelete(options: Handlers) {
  const handlers = useRef(options);
  const queueRef = useRef<ReturnType<typeof createUndoDeletes> | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    handlers.current = options;
  });

  function queue() {
    if (!queueRef.current) {
      queueRef.current = createUndoDeletes({
        send: async (path) => {
          const response = await api(path, "DELETE");
          handlers.current.applyDelete(path, response);
        },
        onHiddenChange: setHidden,
        onFailure: (failure) => {
          toast.error(failure.message, { duration: Infinity });
        },
        onCommitted: () => true,
        onExpire: (job) => {
          toast.dismiss(job.path);
        },
      });
    }
    return queueRef.current;
  }

  useEffect(() => {
    const current = queue();
    const flush = () => {
      for (const job of current.takePending()) {
        void fetch("/api/" + job.path, {
          method: "DELETE",
          credentials: "same-origin",
          keepalive: true,
        });
      }
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  useEffect(() => {
    const current = queue();
    const root = document.querySelector("[data-sonner-toaster]");
    if (!root) return;
    const pause = () => current.pauseAll();
    const resume = (event: Event) => {
      const next =
        event instanceof FocusEvent ? (event.relatedTarget as Node | null) : null;
      if (next && root.contains(next)) return;
      if (document.activeElement && root.contains(document.activeElement)) return;
      current.resumeAll();
    };
    root.addEventListener("pointerenter", pause);
    root.addEventListener("pointerleave", resume);
    root.addEventListener("focusin", pause);
    root.addEventListener("focusout", resume);
    return () => {
      root.removeEventListener("pointerenter", pause);
      root.removeEventListener("pointerleave", resume);
      root.removeEventListener("focusin", pause);
      root.removeEventListener("focusout", resume);
    };
  }, []);

  const request: UndoDelete = (input) => {
    const current = queue();
    current.arm(input);
    toast(input.message, {
      id: input.path,
      duration: Infinity,
      description: "Vous pouvez annuler pendant quelques secondes.",
      action: {
        label: "Annuler",
        onClick: () => {
          current.undo(input.id);
        },
      },
      onDismiss: () => {
        const taken = current.take(input.id);
        if (taken) void current.commit(taken);
      },
    });
  };

  return { hidden, request };
}
