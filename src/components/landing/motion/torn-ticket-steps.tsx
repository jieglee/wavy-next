"use client";

import Image from "next/image";
import { motion, type Transition } from "motion/react";
import { ArrowRight, Music2, Sparkle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { siteImage } from "@/lib/site-assets";

type Item = { label: string; title?: string; body: string };

/** Ilustrasi per langkah (Cloudinary wavy/site/banner, PNG 1536×1024 berlatar transparan). Urutan = urutan items. */
const ART = ["venue", "ticket", "buyer", "kartu", "qr-payment"] as const;
const W = 1536;
const H = 1024;

/** Nomor langkah: pink & biru bergantian (01 pink, 02 biru, …). */
const tone = (i: number) => (i % 2 === 0 ? "bg-primary/10 text-primary" : "bg-info-subtle text-info");
/** Legend CAT 1–3: biru, pink, ungu (warna blok kursi di ilustrasi venue). */
const CAT_DOT = ["bg-info", "bg-primary", "bg-primary-glow"] as const;
const num = (i: number) => String(i + 1).padStart(2, "0");
const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Semua gerak lewat satu hook supaya reduced motion konsisten: reveal jadi instan, gerak terus-menerus
 * (melayang, kelip) mati. Props awal sama di server & client (hydration aman).
 */
function useMotion() {
  const reduce = useReducedMotionSafe();
  const reveal = (delay: number, duration = 0.6, y = 16) => ({
    initial: { opacity: 0, y },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.25 },
    transition: reduce ? { duration: 0 } : { duration, delay, ease: EASE },
  });
  const loop = (keyframes: Record<string, number[]>, duration: number, delay = 0) =>
    reduce
      ? {}
      : {
          animate: keyframes,
          transition: { duration, delay, repeat: Infinity, ease: "easeInOut" } satisfies Transition,
        };
  return { reveal, loop };
}

/** Tiga garis aksen kecil (gaya "!!" di ilustrasi). */
function AccentStrokes({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 24" fill="none" aria-hidden className={className}>
      <path d="M4 16 1 22M11 13l-1 9M19 15l4 5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function Twinkle({ className, delay = 0, size = "size-3" }: { className?: string; delay?: number; size?: string }) {
  const { loop } = useMotion();
  return (
    <motion.span
      aria-hidden
      className={cn("absolute inline-flex", className)}
      {...loop({ scale: [1, 1.25, 1], rotate: [0, 12, 0], opacity: [0.7, 1, 0.7] }, 3.2, delay)}
    >
      <Sparkle className={cn(size, "fill-current")} />
    </motion.span>
  );
}

/** 01 — kartu besar: teks ±38% di kiri, venue dominan di kanan, legend kategori kiri bawah. */
function HeroCard({ item, categories, legend }: { item: Item; categories: string[]; legend: string }) {
  const { reveal, loop } = useMotion();
  return (
    <motion.li
      {...reveal(0.15, 0.8, 24)}
      className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-primary/15 bg-gradient-to-br from-primary-glow/[0.09] via-background to-primary/[0.08] p-5 shadow-[0_18px_50px_-24px] shadow-primary-glow/25 sm:p-8"
    >
      {/* partikel halus di sekitar kartu (dekorasi saja) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <span className="absolute left-[46%] top-8 size-1.5 rounded-full bg-primary/30" />
        <span className="absolute bottom-16 right-10 size-2 rounded-full bg-primary-glow/25" />
        <span className="absolute right-[38%] top-[18%] size-1 rounded-full bg-info/40" />
        <span className="absolute -right-10 -top-10 size-40 rounded-full bg-primary/[0.06] blur-2xl" />
        <span className="absolute -bottom-16 -left-10 size-48 rounded-full bg-primary-glow/[0.08] blur-2xl" />
      </div>

      <div className="grid flex-1 items-center gap-3 sm:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] sm:gap-4">
        <div className="relative min-w-0">
          <div className="flex items-center gap-2.5">
            <span className={cn("inline-flex size-8 items-center justify-center rounded-full text-xs font-bold", tone(0))}>
              {num(0)}
            </span>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{item.label}</span>
          </div>
          <h3 className="relative mt-4 font-display text-[22px] font-bold leading-[1.2] tracking-tight text-foreground sm:text-[26px] lg:text-[30px]">
            {item.title}
            <Twinkle className="-top-3 right-0 text-primary-glow/70 sm:-right-3" delay={0.4} />
          </h3>
          <p className="mt-3 max-w-[260px] text-sm leading-6 text-muted-foreground sm:text-[15px]">{item.body}</p>
        </div>

        {/* venue: margin negatif mengimbangi glow transparan di PNG, jadi isi ilustrasi tetap utuh tapi lebih besar */}
        <div className="relative -mx-2 sm:-my-4 sm:-ml-2 sm:-mr-6 lg:-my-8 lg:-mr-10">
          <motion.div {...loop({ y: [0, -7, 0], rotate: [0, -0.6, 0] }, 4.6)}>
            <Image
              src={siteImage(`banner/${ART[0]}`)}
              alt=""
              width={W}
              height={H}
              sizes="(min-width: 1024px) 560px, (min-width: 640px) 60vw, 100vw"
              className="h-auto w-full object-contain"
            />
          </motion.div>
          <motion.span
            aria-hidden
            className="absolute right-[9%] top-[10%] inline-flex text-primary"
            {...loop({ opacity: [0.65, 1, 0.65], scale: [1, 1.1, 1] }, 2.8, 0.6)}
          >
            <AccentStrokes className="w-6 sm:w-8" />
          </motion.span>
          <Twinkle className="left-[6%] top-[16%] text-primary-glow/60" size="size-2.5" delay={1.2} />
          <Twinkle className="bottom-[14%] right-[4%] text-primary/50" size="size-2" delay={2} />
        </div>
      </div>

      <ul aria-label={legend} className="mt-4 flex flex-wrap items-center gap-2 sm:mt-2">
        {categories.map((c, i) => (
          <li
            key={c}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/85 px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm shadow-foreground/5"
          >
            <span aria-hidden className={cn("size-2.5 rounded-full", CAT_DOT[i])} />
            {c}
          </li>
        ))}
      </ul>
    </motion.li>
  );
}

/** 02–05 — kartu kecil: nomor kiri, judul + deskripsi, ilustrasi melayang pelan di kanan. */
function StepCard({ item, index }: { item: Item; index: number }) {
  const { reveal, loop } = useMotion();
  return (
    <motion.li {...reveal(0.35 + index * 0.12, 0.55)} className="flex min-w-0">
      <div className="group flex min-w-0 flex-1 items-center gap-3 rounded-[20px] border border-border bg-surface-raised py-3 pl-4 pr-3 shadow-sm shadow-foreground/5 transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-primary-glow/30 hover:shadow-md hover:shadow-primary-glow/10 sm:gap-4">
        <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold", tone(index))}>
          {num(index)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold leading-snug text-foreground sm:text-base">{item.label}</h3>
          <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">{item.body}</p>
        </div>
        <motion.div
          className="w-[84px] shrink-0 sm:w-[100px]"
          {...loop({ y: [0, -4, 0], rotate: [0, index % 2 ? 1.2 : -1.2, 0] }, 3.6 + index * 0.45, index * 0.35)}
        >
          <Image
            src={siteImage(`banner/${ART[index]}`)}
            alt=""
            width={W}
            height={H}
            sizes="100px"
            className="h-auto w-full object-contain transition-transform duration-300 ease-out group-hover:scale-[1.04]"
          />
        </motion.div>
      </div>
    </motion.li>
  );
}

/**
 * Landing "Dari pilih kursi sampai gate" (DESIGN.md §4: modular, satu modul besar untuk poin utama).
 * Desktop: kartu 01 ±65% di kiri, 02–05 bertumpuk di kanan. Tablet: 01 penuh, 02–05 grid 2×2. HP: satu kolom.
 */
export function TornTicketSteps() {
  const t = useTranslations("Landing.steps");
  const { reveal, loop } = useMotion();
  const items = t.raw("items") as Item[];
  const categories = t.raw("categories") as string[];
  const [hero, ...rest] = items;

  return (
    <section aria-labelledby="steps-title" className="overflow-hidden bg-background px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <motion.div {...reveal(0, 0.6)} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2
              id="steps-title"
              className="font-display text-xl font-bold text-foreground sm:text-2xl"
            >
              <AccentStrokes className="mr-1.5 inline-block w-4 -translate-y-1.5 -scale-x-100 align-top text-primary sm:w-5" />
              {t("title")}
              <motion.span
                aria-hidden
                className="ml-2 inline-flex align-top text-primary-glow/70"
                {...loop({ y: [0, -4, 0], rotate: [0, 8, 0] }, 3.4)}
              >
                <Music2 className="size-4 sm:size-5" />
              </motion.span>
            </h2>
            <p className="relative mt-1.5 inline-block pr-5 text-sm text-muted-foreground">
              {t("subtitle")}
              <Twinkle className="-top-1 right-0 text-primary-glow/70" delay={0.8} />
            </p>
          </div>
          <Link href="/how-to-buy" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            {t("more")}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </motion.div>

        <ol className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:gap-5">
          <HeroCard item={hero} categories={categories} legend={t("legend")} />
          <li className="min-w-0">
            <ol start={2} className="grid h-full grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-1 lg:grid-rows-4">
              {rest.map((item, i) => (
                <StepCard key={item.label} item={item} index={i + 1} />
              ))}
            </ol>
          </li>
        </ol>
      </div>
    </section>
  );
}
