"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-4 rounded-xl border bg-card p-8">
        <h1 className="text-xl font-semibold">Quelque chose s’est mal passé</h1>
        <p role="alert" className="text-sm text-muted-foreground">
          L’écran n’a pas pu s’afficher. Vous pouvez réessayer.
        </p>
        <Button type="button" onClick={() => retry()}>
          Réessayer
        </Button>
      </div>
    </main>
  );
}
