"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type PillNavItem = {
  id: string;
  label: string;
  shortLabel?: string;
  href: string;
  icon: LucideIcon;
  badge?: ReactNode;
  badgeText?: string;
};

function useScrollEdges(ref: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setEdges({
        start: el.scrollLeft > 8,
        end: el.scrollLeft + el.clientWidth < el.scrollWidth - 8,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [ref]);
  return edges;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Barre de navigation en pastilles, inspirée du Pill Nav de React Bits :
 * la pastille active glisse avec un ressort, et un disque remonte sous le
 * libellé survolé pendant que celui-ci bascule.
 */
export function PillNav({
  items,
  activeId,
  ariaLabel = "Navigation principale",
  embedded = false,
}: {
  items: PillNavItem[];
  activeId: string;
  ariaLabel?: string;
  embedded?: boolean;
}) {
  const scrollerRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const dotRef = useRef<HTMLSpanElement>(null);
  const motion = useRef({ x: 0, v: 0 });
  const itemsRef = useRef(items);
  const edges = useScrollEdges(scrollerRef);
  const itemKey = items.map((item) => item.id).join("|");

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    const track = trackRef.current;
    const dot = dotRef.current;
    if (!track || !dot) return;
    const index = itemsRef.current.findIndex((item) => item.id === activeId);
    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let active = true;

    const target = () => {
      const item = itemRefs.current[index];
      return item ? item.offsetLeft + item.offsetWidth / 2 : 0;
    };

    const render = () => {
      const state = motion.current;
      const pull = clamp(Math.abs(state.v) / 700, 0, 2.2);
      dot.style.opacity = "1";
      dot.style.transform = `translate3d(${state.x}px, 0, 0) scaleX(${1 + pull})`;
    };

    const tick = (now: number) => {
      raf = 0;
      const state = motion.current;
      const to = target();
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      if (reduceQuery.matches) {
        state.x = to;
        state.v = 0;
        render();
        return;
      }
      const k = 360;
      const zeta = 0.85;
      const steps = Math.ceil(dt / (1 / 240));
      const step = dt / steps;
      for (let i = 0; i < steps; i++) {
        state.v +=
          (-k * (state.x - to) - 2 * zeta * Math.sqrt(k) * state.v) * step;
        state.x += state.v * step;
      }
      render();
      if (Math.abs(state.x - to) > 0.05 || Math.abs(state.v) > 0.5)
        raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    render();
    start();

    const observer = new ResizeObserver(() => {
      if (reduceQuery.matches) {
        motion.current.x = target();
        motion.current.v = 0;
        render();
      } else {
        start();
      }
    });
    observer.observe(track);
    for (const item of itemRefs.current) {
      if (item) observer.observe(item);
    }
    document.fonts?.ready
      .then(() => {
        if (active) start();
      })
      .catch(() => {});
    const onMotionChange = () => start();
    reduceQuery.addEventListener("change", onMotionChange);

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      reduceQuery.removeEventListener("change", onMotionChange);
    };
  }, [activeId, itemKey]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const index = itemsRef.current.findIndex((item) => item.id === activeId);
    const item = itemRefs.current[index];
    if (!scroller || !item) return;
    const scrollerRect = scroller.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const margin = 24;
    const left = itemRect.left - scrollerRect.left;
    const right = itemRect.right - scrollerRect.right;
    if (left < margin || right > -margin) {
      scroller.scrollBy({
        left: left < margin ? left - margin : right + margin,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    }
  }, [activeId, itemKey]);

  return (
    <div
      className={cn(
        "relative min-w-0",
        !embedded && "mx-auto hidden max-w-7xl md:block",
      )}
    >
      <nav
        ref={scrollerRef}
        id="nav-desktop"
        aria-label={ariaLabel}
        className={cn(
          "flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          !embedded && "px-4 py-2",
        )}
      >
        <div className="mx-auto flex shrink-0 items-center rounded-full border border-white/[0.08] bg-card/70 p-1 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
          <div ref={trackRef} className="relative flex items-center gap-0.5">
            {items.map((item, index) => {
              const active = item.id === activeId;
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  ref={(node) => {
                    itemRefs.current[index] = node;
                  }}
                  id={`nav-${item.id}`}
                  href={item.href}
                  scroll={false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative isolate inline-flex h-9 shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-2 text-[13px] font-medium tracking-[-0.005em] whitespace-nowrap transition-colors duration-300 outline-none focus-visible:ring-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none xl:px-3",
                    active
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="sr-only">
                    {item.label}
                    {item.badgeText ? ` ${item.badgeText}` : ""}
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-full left-1/2 -z-10 aspect-square w-[220%] -translate-x-1/2 -translate-y-1/2 scale-0 rounded-full bg-primary transition-transform duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-focus-visible:scale-100 group-hover:scale-100 motion-reduce:transition-none"
                  />
                  <span
                    aria-hidden="true"
                    className="relative z-10 inline-flex translate-y-0 items-center gap-1.5 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:group-focus-visible:-translate-y-7 lg:group-hover:-translate-y-7"
                  >
                    <Icon
                      size={17}
                      aria-hidden="true"
                      className={cn(
                        "shrink-0 transition-colors duration-300",
                        active ? "text-primary" : "text-muted-foreground",
                        "group-focus-visible:text-primary-foreground group-hover:text-primary-foreground",
                      )}
                    />
                    <span className="hidden lg:inline xl:hidden">
                      {item.shortLabel ?? item.label}
                    </span>
                    <span className="hidden xl:inline">{item.label}</span>
                    {item.badge}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 z-10 inline-flex translate-y-7 items-center justify-center gap-1.5 text-primary-foreground transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none lg:group-focus-visible:translate-y-0 lg:group-hover:translate-y-0"
                  >
                    <Icon size={17} aria-hidden="true" className="shrink-0" />
                    <span className="hidden lg:inline xl:hidden">
                      {item.shortLabel ?? item.label}
                    </span>
                    <span className="hidden xl:inline">{item.label}</span>
                    {item.badge}
                  </span>
                </Link>
              );
            })}
            <span
              ref={dotRef}
              aria-hidden="true"
              className="pointer-events-none absolute -ml-0.5 bottom-0.5 left-0 size-1 rounded-full bg-primary opacity-0 shadow-[0_0_12px_var(--primary)] will-change-transform"
            />
          </div>
        </div>
      </nav>
      {edges.start && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-linear-to-r from-background to-transparent"
        />
      )}
      {edges.end && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-linear-to-l from-background to-transparent"
        />
      )}
    </div>
  );
}
