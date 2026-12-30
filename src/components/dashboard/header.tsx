"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Crown,
  LayoutDashboard,
  CalendarDays,
  Radio,
  Users,
  Bell,
  Megaphone,
  LogOut,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { tabHref, tabMeta, type TabId } from "@/lib/navigation";
import type { Member } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PillNav } from "@/components/ui/pill-nav";
import { cn } from "@/lib/utils";

const tabIcons: Record<TabId, LucideIcon> = {
  apercu: LayoutDashboard,
  disponibilites: CalendarDays,
  emissions: Radio,
  equipe: Users,
  rappels: Bell,
  publications: Megaphone,
};

export const tabs = (Object.keys(tabMeta) as TabId[]).map((id) => ({
  id,
  ...tabMeta[id],
  icon: tabIcons[id],
}));

export type NavBadge = { count: number; label: string };

export function NavCount({ count, label }: NavBadge) {
  if (count <= 0) return null;
  const visible = count > 99 ? "99+" : String(count);
  return (
    <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-warning px-1 text-xs font-semibold text-warning-foreground">
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">
        {count} {label}
      </span>
    </span>
  );
}

function useVisibleBottom() {
  const [bottom, setBottom] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const gap = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      setBottom((current) => (current === gap ? current : gap));
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);
  return bottom;
}

export function Header({
  tab,
  member,
  badges,
  onLogout,
}: {
  tab: TabId;
  member: Member | undefined;
  badges: Partial<Record<TabId, NavBadge>>;
  onLogout: () => void;
}) {
  const visibleBottom = useVisibleBottom();
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-background/80 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-x-3 px-4 md:px-6">
          <Link
            href={tabHref("apercu")}
            scroll={false}
            className="col-start-1 row-start-1 flex h-14 shrink-0 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label="Chronos by LMT Media, accueil"
          >
            <Image
              src="/branding/lmt-logo.png"
              alt="LMT Media"
              width={1150}
              height={499}
              priority
              className="h-8 w-auto"
              style={{ width: "auto", height: "2rem" }}
            />
            <span className="text-base font-bold tracking-tight whitespace-nowrap">
              Chronos
              <span className="ml-1.5 text-xs font-medium text-muted-foreground">
                by LMT
              </span>
            </span>
          </Link>
          <div className="col-start-3 row-start-1 flex h-14 items-center justify-self-end gap-2">
            <span
              className="size-2 rounded-full bg-success"
              aria-hidden="true"
            />
            <span className="max-w-24 truncate text-xs sm:max-w-40">
              {member?.name}
            </span>
            {member?.role === "ADMIN" && (
              <span className="text-primary">
                <Crown size={15} aria-hidden="true" />
                <span className="sr-only">Admin</span>
              </span>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Se déconnecter"
              onClick={onLogout}
            >
              <LogOut size={17} />
            </Button>
          </div>
          <div className="col-span-3 row-start-2 hidden min-w-0 py-2 md:col-span-1 md:col-start-2 md:row-start-1 md:block md:py-0">
            <PillNav
              embedded
              ariaLabel="Navigation principale"
              activeId={tab}
              items={tabs.map(({ id, label, short, icon }) => ({
                id,
                label,
                shortLabel: short,
                icon,
                href: tabHref(id),
                badge: badges[id] ? <NavCount {...badges[id]} /> : null,
                badgeText: badges[id]
                  ? `${badges[id].count} ${badges[id].label}`
                  : undefined,
              }))}
            />
          </div>
        </div>
      </header>
      <nav
        className="fixed inset-x-3 z-30 flex h-16 items-stretch gap-0.5 rounded-2xl border border-white/[0.08] bg-card/80 p-1 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl md:hidden"
        style={{ bottom: visibleBottom + 12 }}
        aria-label="Navigation principale"
      >
        {tabs.map(({ id, label, short, icon: Icon }) => {
          const active = tab === id;
          const badge = badges[id];
          return (
            <Link
              key={id}
              href={tabHref(id)}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] leading-none transition-colors duration-300 outline-none focus-visible:ring-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                active
                  ? "bg-linear-to-b from-primary/20 to-primary/5 text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="sr-only">
                {label}
                {badge && badge.count > 0
                  ? ` ${badge.count} ${badge.label}`
                  : ""}
              </span>
              {active && (
                <i
                  aria-hidden="true"
                  className="absolute top-1 h-0.5 w-5 rounded-full bg-primary shadow-[0_0_8px_var(--primary)]"
                />
              )}
              <span className="relative" aria-hidden="true">
                <Icon
                  size={18}
                  className={active ? "text-primary" : undefined}
                />
                {badge && badge.count > 0 ? (
                  <span className="absolute -top-1.5 -right-2 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-warning px-1 text-xs font-semibold text-warning-foreground">
                    {badge.count > 99 ? "99+" : badge.count}
                  </span>
                ) : null}
              </span>
              <span className="max-w-full truncate" aria-hidden="true">
                {short}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
