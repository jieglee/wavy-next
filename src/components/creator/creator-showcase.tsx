"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Music2, Users } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { EventArtwork } from "@/components/concerts/event-poster";
import type { Concert, TicketCategory } from "@/types/type";
import { cn } from "@/lib/utils";

type ShowcaseEvent = Concert & { capacity: number | null; genre: string | null };
type ConcertDetail = { genre?: string | null; ticket_categories?: TicketCategory[] };

const MAX = 8;
const extract = (data: unknown): Concert[] => {
  if (Array.isArray(data)) return data as Concert[];
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    for (const k of ["concerts", "data", "events"]) if (Array.isArray(d[k])) return d[k] as Concert[];
  }
  return [];
};

/**
 * Event asli dari GET /concerts; kapasitas = jumlah kuota kategori tiket dari GET /concerts/:id.
 * Kalau detail satu event gagal, kartunya tetap tampil tanpa baris kapasitas.
 */
async function loadShowcase(): Promise<ShowcaseEvent[]> {
  const list = extract(await apiGet<unknown>("/concerts")).slice(0, MAX);
  const details = await Promise.allSettled(list.map((c) => apiGet<ConcertDetail>(`/concerts/${c.id}`)));
  return list.map((c, i) => {
    const d = details[i].status === "fulfilled" ? details[i].value : null;
    const cats = d?.ticket_categories ?? [];
    const capacity = cats.length > 0 ? cats.reduce((s, k) => s + Number(k.quota || 0), 0) : null;
    return { ...c, capacity, genre: d?.genre || null };
  });
}

/** Lebar layar â†’ ukuran kartu & jarak geser antar-lapisan (px). */
function useStageSize() {
  const [w, setW] = useState(1280);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  if (w < 640) return { card: Math.min(300, w - 72), step: Math.min(300, w - 72) * 0.86, side: 1 };
  if (w < 1024) return { card: 300, step: 210, side: 1 };
  return { card: 320, step: 230, side: 2 };
}

function ShowcaseCard({ e, focused }: { e: ShowcaseEvent; focused: boolean }) {
  const t = useTranslations("Creator.showcase");
  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[box-shadow,border-color] duration-300",
        focused
          ? "border-primary/20 shadow-[0_28px_60px_-28px_color-mix(in_oklab,var(--primary)_55%,transparent)]"
          : "border-border shadow-[0_16px_40px_-28px_color-mix(in_oklab,var(--foreground)_45%,transparent)]",
      )}
    >
      <div className="relative aspect-[4/3] bg-muted">
        <EventArtwork poster={e.poster_url} banner={e.banner_url} title={e.title} ratio={4 / 3} />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground backdrop-blur-sm">
          <Music2 className="size-3 text-primary" aria-hidden />
          {e.category || t("typeFallback")}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="line-clamp-1 font-display text-lg font-bold text-foreground">{e.title}</h3>
        {e.artist_name && <p className="line-clamp-1 text-sm text-muted-foreground">{t("by", { name: e.artist_name })}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-dashed border-border pt-3 text-xs">
          {e.capacity !== null && (
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <Users className="size-3.5 text-info" aria-hidden />
              {t("capacity", { count: e.capacity })}
            </span>
          )}
          {e.genre && (
            <span className="rounded-full bg-info-subtle px-2 py-0.5 font-medium text-info">{e.genre}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function Coverflow({ items }: { items: ShowcaseEvent[] }) {
  const t = useTranslations("Creator.showcase");
  const router = useRouter();
  const reduce = useReducedMotionSafe();
  const { card, step, side } = useStageSize();
  const [active, setActive] = useState(Math.min(1, items.length - 1));
  const n = items.length;
  const cardH = Math.round(card * 0.75 + 150); // poster 4:3 + isi kartu
  const go = useCallback((dir: number) => setActive((a) => (a + dir + n) % n), [n]);

  // swipe (sentuh & mouse): geser > 40px = pindah satu kartu
  const start = useRef<number | null>(null);
  const moved = useRef(false);

  // posisi relatif terhadap kartu aktif, melingkar supaya kiri-kanan selalu terisi
  const offset = (i: number) => {
    let d = i - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  };

  return (
    <div>
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={t("carouselLabel")}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
        onPointerDown={(e) => {
          start.current = e.clientX;
          moved.current = false;
        }}
        onPointerMove={(e) => {
          if (start.current !== null && Math.abs(e.clientX - start.current) > 8) moved.current = true;
        }}
        onPointerUp={(e) => {
          if (start.current === null) return;
          const dx = e.clientX - start.current;
          start.current = null;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        }}
        onPointerCancel={() => (start.current = null)}
        className="relative mx-auto touch-pan-y select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
        style={{ height: cardH + 24 }}
      >
        {items.map((e, i) => {
          const d = offset(i);
          const abs = Math.abs(d);
          const visible = abs <= side;
          const focused = d === 0;
          return (
            <motion.div
              key={e.id}
              aria-hidden={!focused}
              initial={false}
              animate={{
                x: d * step,
                scale: focused ? 1 : 1 - 0.1 * abs,
                opacity: visible ? 1 : 0,
                // kartu belakang diredupkan lewat filter (bukan opacity) supaya kartu di bawahnya tidak tembus
                filter: focused ? "brightness(1) saturate(1)" : abs === 1 ? "brightness(0.97) saturate(0.85)" : "brightness(0.93) saturate(0.7)",
              }}
              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 30, mass: 0.8 }}
              className="absolute left-1/2 top-0"
              style={{ width: card, marginLeft: -card / 2, zIndex: 10 - abs, pointerEvents: visible ? "auto" : "none" }}
            >
              <button
                type="button"
                tabIndex={focused ? 0 : -1}
                aria-label={focused ? e.title : t("focus", { title: e.title })}
                onClick={() => {
                  if (moved.current) return;
                  if (focused) router.push(`/concerts/${e.id}`);
                  else setActive(i);
                }}
                className="block h-full w-full cursor-pointer text-left"
                style={{ height: cardH }}
              >
                <ShowcaseCard e={e} focused={focused} />
              </button>
            </motion.div>
          );
        })}

        {/* panah kiri-kanan menempel di tepi kartu utama, sejajar tengah poster */}
        {[
          { dir: -1, label: t("prev"), Icon: ChevronLeft, left: `calc(50% - ${card / 2}px)` },
          { dir: 1, label: t("next"), Icon: ChevronRight, left: `calc(50% + ${card / 2}px)` },
        ].map(({ dir, label, Icon, left }) => (
          <button
            key={dir}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={() => go(dir)}
            aria-label={label}
            className="absolute z-20 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-[0_8px_20px_-8px_color-mix(in_oklab,var(--foreground)_35%,transparent)] backdrop-blur-sm transition-[color,border-color,scale] hover:border-primary/40 hover:text-primary motion-safe:hover:scale-105 motion-safe:active:scale-95"
            style={{ left, top: (card * 0.75) / 2 }}
          >
            <Icon className="size-5" aria-hidden />
          </button>
        ))}
      </div>

      {/* indikator posisi */}
      <div className="mt-6 flex items-center justify-center">
        <div className="flex items-center gap-1.5">
          {items.map((e, i) => (
            <button
              key={e.id}
              type="button"
              onClick={() => setActive(i)}
              aria-label={t("goTo", { n: i + 1 })}
              aria-current={i === active}
              className={cn("h-1.5 rounded-full transition-all duration-300", i === active ? "w-6 bg-primary" : "w-1.5 bg-input hover:bg-muted-foreground/40")}
            />
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {items[active]?.title}
      </p>
    </div>
  );
}

/** Section "Beragam konser sudah tayang di Wavy": heading di tengah + kartu bertumpuk ala coverflow. */
export function CreatorShowcase() {
  const t = useTranslations("Creator.showcase");
  const events = useApiResource("creator-showcase", loadShowcase);
  return (
    <section
      aria-labelledby="creator-showcase-title"
      className="relative overflow-x-clip bg-background py-16 sm:py-24"
    >
      {/* latar lembut pink kiri, biru kanan */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-0"
        style={{
          background:
            "radial-gradient(40% 50% at 20% 60%, color-mix(in oklab, var(--primary) 7%, transparent), transparent 70%), radial-gradient(40% 50% at 80% 60%, color-mix(in oklab, var(--info) 7%, transparent), transparent 70%)",
        }}
      />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="creator-showcase-title" className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl sm:leading-tight">
            {t.rich("title", { accent: (chunks) => <span className="text-primary">{chunks}</span> })}
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">{t("subtitle")}</p>
        </div>
        <div className="mt-10 sm:mt-14">
          <AsyncContent resource={events} loadingRows={2} empty={<EmptyState title={t("empty")} />}>
            {(list) => <Coverflow items={list} />}
          </AsyncContent>
        </div>
      </div>
    </section>
  );
}
