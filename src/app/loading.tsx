import { TabSkeleton } from "@/components/dashboard/tab-skeleton";

export default function Loading() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 py-10 md:px-6">
      <h1 className="sr-only">Chargement de Chronos</h1>
      <TabSkeleton label="Tout se prépare…" />
    </main>
  );
}
