"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid } from "lucide-react";
import { useTranslations } from "next-intl";
import { EVENT_CATEGORIES, type EventCategorySlug } from "@/lib/event-categories";
import { cn } from "@/lib/utils";

/**
 * Kategori ala LOKET: ikon di atas, nama di bawah, lebar seragam, garis pembatas di bawah;
 * kategori aktif biru dengan garis bawah biru. Bisa digeser horizontal, dengan tombol panah
 * di kanan (dan kiri setelah digeser): satu klik = geser tepat satu kategori, dianimasikan mulus
 * (ease-out). Klik beruntun menumpuk tujuan (2 klik cepat = 2 kategori) tanpa animasi tersendat.
 */
const STEP_MS = 320;
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;

export function CategoryTabs({
  selected,
  onSelect,
}: {
  selected: EventCategorySlug | null;
  onSelect: (slug: EventCategorySlug | null) => void;
}) {
  const t = useTranslations("ConcertsExplore");
  const tc = useTranslations("EventCategories");
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  // animasi geser yang sedang berjalan: tujuan akhir + id frame, supaya klik beruntun melanjutkan dari tujuan terakhir
  const anim = useRef<{ target: number; frame: number } | null>(null);

  useEffect(() => () => {
    if (anim.current) cancelAnimationFrame(anim.current.frame);
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () =>
      setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
    const raf = requestAnimationFrame(update);
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  // kategori terpilih (mis. dari modal Category di navbar) digulir ke tampilan
  useEffect(() => {
    scroller.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [selected]);

  const scrollBy = (dir: 1 | -1) => {
    const el = scroller.current;
    const item = el?.firstElementChild as HTMLElement | null;
    if (!el || !item) return;
    const step = item.offsetWidth;
    const max = el.scrollWidth - el.clientWidth;
    // mulai dari tujuan animasi yang sedang jalan (bukan posisi tengah animasi), dibulatkan ke batas kategori
    const from = anim.current ? anim.current.target : el.scrollLeft;
    const target = Math.max(0, Math.min(max, Math.round(from / step) * step + dir * step));
    if (anim.current) cancelAnimationFrame(anim.current.frame);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      anim.current = null;
      el.scrollLeft = target;
      return;
    }
    const start = el.scrollLeft;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / STEP_MS);
      el.scrollLeft = start + (target - start) * easeOutCubic(p);
      if (p < 1) anim.current = { target, frame: requestAnimationFrame(tick) };
      else anim.current = null;
    };
    anim.current = { target, frame: requestAnimationFrame(tick) };
  };

  const items = [
    { slug: null, icon: LayoutGrid, label: t("all") },
    ...EVENT_CATEGORIES.map((c) => ({ slug: c.slug, icon: c.icon, label: tc(`names.${c.slug}`) })),
  ];

  const arrow = "absolute top-1/2 z-10 flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md transition-colors hover:bg-muted";

  return (
    <div className="relative border-b border-border">
      <div ref={scroller} className="scrollbar-hide flex overflow-x-auto">
        {items.map(({ slug, icon: Icon, label }) => {
          const active = selected === slug;
          return (
            <button
              key={slug ?? "all"}
              type="button"
              onClick={() => onSelect(slug)}
              aria-pressed={active}
              className={cn(
                "relative flex w-24 shrink-0 flex-col items-center gap-2 px-2 pb-3 pt-2 text-center text-xs transition-colors sm:w-28",
                active ? "font-semibold text-info" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="size-7" strokeWidth={1.6} aria-hidden />
              <span className="line-clamp-2 leading-tight">{label}</span>
              <span
                aria-hidden
                className={cn("absolute inset-x-3 bottom-0 h-0.5 rounded-full", active ? "bg-info" : "bg-transparent")}
              />
            </button>
          );
        })}
      </div>
      {!edges.start && (
        <>
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-surface to-transparent" />
          <button type="button" onClick={() => scrollBy(-1)} aria-label={t("prevCategories")} className={cn(arrow, "left-0")}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
        </>
      )}
      {!edges.end && (
        <>
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-surface to-transparent" />
          <button type="button" onClick={() => scrollBy(1)} aria-label={t("nextCategories")} className={cn(arrow, "right-0")}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </>
      )}
    </div>
  );
}
