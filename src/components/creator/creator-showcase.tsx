"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
  // mobile: sisakan ruang di kiri-kanan untuk panah supaya tidak menutupi kartu aktif
  if (w < 640) return { card: Math.min(300, w - 120), step: Math.min(300, w - 120) * 0.86, side: 1 };
  if (w < 1024) return { card: 320, step: 230, side: 1 };
  if (w < 1280) return { card: 340, step: 240, side: 1 };
  // desktop lebar: kartu utama lebih besar, dua lapis kartu samping menumpuk di belakangnya
  return { card: 360, step: 250, side: 2 };
}

/** Padding banner (px) — dipakai juga untuk menghitung tinggi kartu & posisi panah. */
const BANNER_PAD = 12;

/**
 * Kartu event: banner berwarna turunan poster (poster yang sama, diblur & diperbesar sebagai latar)
 * berisi poster rounded + judul putih, lalu tiga baris info (label tebal kiri, nilai kanan) di latar putih.
 */
function ShowcaseCard({ e, focused }: { e: ShowcaseEvent; focused: boolean }) {
  const t = useTranslations("Creator.showcase");
  const rows = [
    { label: t("rowCreator"), value: e.artist_name || "–" },
    { label: t("rowVisitors"), value: e.capacity !== null ? t("capacity", { count: e.capacity }) : "–" },
    { label: t("rowType"), value: [e.category || t("typeFallback"), e.genre].filter(Boolean).join(" · ") },
  ];
  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-[1.5rem] border bg-card transition-[box-shadow,border-color] duration-300",
        focused
          ? "border-transparent shadow-[0_24px_48px_-24px_color-mix(in_oklab,var(--foreground)_38%,transparent)]"
          : "border-border shadow-[0_12px_28px_-22px_color-mix(in_oklab,var(--foreground)_30%,transparent)]",
      )}
    >
      <div className="relative isolate overflow-hidden" style={{ padding: BANNER_PAD }}>
        {/* warna banner = poster itu sendiri, diblur → tiap kartu menyatu dengan posternya */}
        <div aria-hidden className="absolute inset-0 -z-20 scale-150 blur-2xl saturate-[1.15]">
          <EventArtwork poster={e.poster_url} banner={e.banner_url} title={e.title} ratio={4 / 3} />
        </div>
        {/* gradasi tipis di bawah agar judul putih selalu terbaca, tanpa meredupkan poster */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-2/5 bg-linear-to-t from-foreground/45 to-transparent" />
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted shadow-[0_10px_24px_-12px_color-mix(in_oklab,var(--foreground)_55%,transparent)] ring-1 ring-primary-foreground/25">
          <EventArtwork poster={e.poster_url} banner={e.banner_url} title={e.title} ratio={4 / 3} />
        </div>
        <h3 className="mt-3 line-clamp-2 flex min-h-[3rem] items-center justify-center px-2 text-center font-display text-base font-bold leading-6 text-primary-foreground [text-shadow:0_1px_8px_color-mix(in_oklab,var(--foreground)_45%,transparent)] sm:text-[1.0625rem]">
          {e.title}
        </h3>
      </div>
      <dl className="flex flex-1 flex-col justify-center divide-y divide-border px-4 py-1 text-xs text-foreground sm:px-5 sm:text-sm">
        {rows.map(({ label, value }) => (
          <div key={label} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 py-2.5 sm:gap-4">
            <dt className="font-semibold text-foreground">{label}</dt>
            <dd className="line-clamp-2 break-words text-right text-foreground/75">{value}</dd>
          </div>
        ))}
      </dl>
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
  const posterH = (card - BANNER_PAD * 2) * 0.75; // tinggi poster 4:3 di dalam banner
  const cardH = Math.round(posterH + BANNER_PAD * 2 + 60 + 150); // banner (poster 4:3 + judul 2 baris) + 3 baris info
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
        style={{ height: cardH + 36 }}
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
                // jarak lapisan kedua lebih rapat supaya tumpukan terasa satu komposisi
                x: Math.sign(d) * (abs <= 1 ? abs * step : step + (abs - 1) * step * 0.6),
                y: abs * 14,
                scale: focused ? 1 : 1 - 0.12 * abs,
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

        {/* panah di sisi paling kiri & kanan area carousel, simetris dan sejajar tengah kartu aktif */}
        {[
          { dir: -1, label: t("prev"), Icon: ChevronLeft, side: "left-0" },
          { dir: 1, label: t("next"), Icon: ChevronRight, side: "right-0" },
        ].map(({ dir, label, Icon, side }) => (
          <button
            key={dir}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={() => go(dir)}
            aria-label={label}
            className={cn(
              "absolute z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-[0_6px_16px_-8px_color-mix(in_oklab,var(--foreground)_40%,transparent)] transition-[color,background-color,border-color,scale] hover:border-primary hover:bg-primary hover:text-primary-foreground motion-safe:hover:scale-105 motion-safe:active:scale-95 sm:size-12",
              side,
            )}
            style={{ top: cardH / 2 }}
          >
            <Icon className="size-5" aria-hidden />
          </button>
        ))}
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
      className="relative overflow-x-clip bg-background py-12 sm:py-16"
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
        </div>
        <div className="mt-8 sm:mt-10">
          <AsyncContent resource={events} loadingRows={2} empty={<EmptyState title={t("empty")} />}>
            {(list) => <Coverflow items={list} />}
          </AsyncContent>
        </div>
      </div>
    </section>
  );
}
