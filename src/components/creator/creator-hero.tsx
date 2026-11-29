"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { CalendarDays, CheckCircle2, CreditCard, Mic2, MousePointer2, Music2, QrCode, Sparkles, Ticket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { useLandingConcerts } from "@/components/landing/motion/landing-data";

const mix = (color: string, pct: number) => `color-mix(in oklab, ${color} ${pct}%, transparent)`;
const PINK = "var(--primary)";
const BLUE = "var(--info)";
const WHITE = "var(--background)";

// Latar putih dengan glow tipis pink (kiri) & biru (kanan), sama dengan hero landing utama.
const BASE: CSSProperties = {
  backgroundColor: WHITE,
  backgroundImage: [
    `radial-gradient(50% 65% at -5% 30%, ${mix(PINK, 14)} 0%, ${mix(PINK, 0)} 70%)`,
    `radial-gradient(50% 65% at 105% 30%, ${mix(BLUE, 13)} 0%, ${mix(BLUE, 0)} 70%)`,
    `linear-gradient(to bottom, ${WHITE} 40%, ${mix(PINK, 6)} 80%, ${mix(BLUE, 9)} 100%)`,
  ].join(","),
};

/** Elemen dekoratif yang bergeser mengikuti kursor; `depth` besar = terasa lebih dekat. */
function Floating({
  mx,
  my,
  depth,
  className,
  children,
  float = 0,
}: {
  mx: MotionValue<number>;
  my: MotionValue<number>;
  depth: number;
  className: string;
  children: ReactNode;
  float?: number;
}) {
  const x = useTransform(mx, (v) => v * depth);
  const y = useTransform(my, (v) => v * depth);
  return (
    <motion.div aria-hidden style={{ x, y }} className={`pointer-events-none absolute ${className}`}>
      <div className="creator-float" style={{ "--delay": `${float}s` } as CSSProperties}>
        {children}
      </div>
    </motion.div>
  );
}

/** Kartu kaca putih kecil berisi ikon + label fitur (tanpa angka karangan). */
function GlassCard({ icon, label, accent }: { icon: ReactNode; label: string; accent: string }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-background/85 px-3.5 py-3 text-foreground shadow-[0_18px_40px_-22px_color-mix(in_oklab,var(--foreground)_45%,transparent)] backdrop-blur-md">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg" style={{ background: mix(accent, 14), color: accent }}>
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold">{label}</p>
        <div className="mt-1.5 flex gap-1">
          <span className="h-1.5 w-10 rounded-full" style={{ background: accent }} />
          <span className="h-1.5 w-6 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}

function RotatingWord({ words, reduce }: { words: string[]; reduce: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce || words.length < 2) return;
    const id = setInterval(() => setI((v) => (v + 1) % words.length), 2400);
    return () => clearInterval(id);
  }, [reduce, words.length]);
  return (
    <span className="relative inline-grid align-bottom">
      {/* kata terpanjang menahan lebar supaya judul tidak loncat */}
      <span className="invisible col-start-1 row-start-1 whitespace-nowrap">{words.reduce((a, b) => (b.length > a.length ? b : a), "")}</span>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={words[i]}
          initial={{ y: "60%", opacity: 0, filter: "blur(6px)" }}
          animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "-60%", opacity: 0, filter: "blur(6px)" }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="col-start-1 row-start-1 whitespace-nowrap bg-linear-to-r from-primary to-info bg-clip-text text-transparent"
        >
          {words[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/**
 * Hero halaman kerja sama: latar putih bertema Wavy (pink, biru, putih) dengan sorotan pink-biru yang
 * mengikuti kursor, elemen dekoratif yang bergeser (parallax) sesuai posisi kursor, dan kata jenis
 * event yang berganti. Di layar sentuh / reduced-motion sorotan diam di tengah.
 */
export function CreatorHero() {
  const t = useTranslations("Creator.hero");
  const words = t.raw("words") as string[];
  const reduce = useReducedMotionSafe();
  const ref = useRef<HTMLElement>(null);
  const concerts = useLandingConcerts();

  // posisi kursor relatif tengah hero, -0.5..0.5 (dihaluskan dengan spring)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const mx = useSpring(rawX, { stiffness: 120, damping: 20, mass: 0.6 });
  const my = useSpring(rawY, { stiffness: 120, damping: 20, mass: 0.6 });
  const px = useMotionValue(50);
  const py = useMotionValue(40);
  const spotX = useSpring(px, { stiffness: 140, damping: 22 });
  const spotY = useSpring(py, { stiffness: 140, damping: 22 });
  // sorotan: inti pink, pinggiran biru, memudar ke putih
  const spotlight = useTransform(
    [spotX, spotY] as MotionValue<number>[],
    ([x, y]: number[]) =>
      `radial-gradient(480px circle at ${x}% ${y}%, ${mix(PINK, 18)}, ${mix(BLUE, 12)} 42%, transparent 72%)`,
  );
  const tiltX = useTransform(my, (v) => v * -6);
  const tiltY = useTransform(mx, (v) => v * 6);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = el.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width;
      const fy = (e.clientY - r.top) / r.height;
      rawX.set(fx - 0.5);
      rawY.set(fy - 0.5);
      px.set(fx * 100);
      py.set(fy * 100);
    };
    const onLeave = () => {
      rawX.set(0);
      rawY.set(0);
      px.set(50);
      py.set(40);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce, rawX, rawY, px, py]);

  const list = concerts.data ?? [];
  const venues = new Set(list.map((c) => c.venue).filter(Boolean)).size;

  return (
    <section
      ref={ref}
      aria-labelledby="creator-hero-title"
      className="relative isolate overflow-hidden text-foreground"
      style={BASE}
    >
      {/* grid panggung tipis + sorotan yang mengikuti kursor */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-[0.06]"
        style={{
          backgroundImage: "linear-gradient(var(--foreground) 1px, transparent 1px), linear-gradient(90deg, var(--foreground) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, black, transparent)",
        }}
      />
      <motion.div aria-hidden className="absolute inset-0 -z-10" style={{ backgroundImage: spotlight }} />

      {/* dekorasi parallax (desktop) */}
      <div className="max-lg:hidden">
        <Floating mx={mx} my={my} depth={-40} float={0} className="left-[6%] top-[22%]">
          <GlassCard icon={<Ticket className="size-4.5" />} label={t("cardTicket")} accent={PINK} />
        </Floating>
        <Floating mx={mx} my={my} depth={-60} float={-2} className="left-[10%] bottom-[18%]">
          <GlassCard icon={<CreditCard className="size-4.5" />} label={t("cardPayment")} accent={BLUE} />
        </Floating>
        <Floating mx={mx} my={my} depth={-50} float={-1} className="right-[6%] top-[28%]">
          <GlassCard icon={<QrCode className="size-4.5" />} label={t("cardScan")} accent={BLUE} />
        </Floating>
        <Floating mx={mx} my={my} depth={70} float={-3} className="right-[14%] bottom-[16%]">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_18px_40px_-14px_var(--primary)]">
            <Mic2 className="size-7" />
          </span>
        </Floating>
        <Floating mx={mx} my={my} depth={90} float={-1.5} className="left-[22%] top-[12%]">
          <Sparkles className="size-7 text-primary" />
        </Floating>
        <Floating mx={mx} my={my} depth={110} float={-2.5} className="right-[24%] top-[12%]">
          <Music2 className="size-8 text-info" />
        </Floating>
        <Floating mx={mx} my={my} depth={80} float={-4} className="left-[26%] bottom-[10%]">
          <span className="flex size-11 items-center justify-center rounded-full border border-border bg-background/85 text-info shadow-sm backdrop-blur-md">
            <CalendarDays className="size-5" />
          </span>
        </Floating>
        <Floating mx={mx} my={my} depth={60} float={-0.5} className="right-[30%] bottom-[8%]">
          <span className="flex size-10 items-center justify-center rounded-full bg-info text-info-foreground shadow-[0_14px_30px_-12px_var(--info)]">
            <CheckCircle2 className="size-5" />
          </span>
        </Floating>
      </div>

      <motion.div
        style={reduce ? undefined : { rotateX: tiltX, rotateY: tiltY, transformPerspective: 1200 }}
        className="relative mx-auto flex min-h-[min(760px,calc(100svh-72px))] max-w-4xl flex-col items-center justify-center px-5 py-20 text-center sm:py-24"
      >
        {/* logo Wavy Creator (kanvas 1:1, logo di pita tengah → dipotong ke ±2.2:1) */}
        <div className="relative aspect-[2.2/1] w-[180px] overflow-hidden sm:w-[240px]">
          <Image
            src="/images/banner/wavy-creator.png"
            alt={t("eyebrow")}
            fill
            priority
            sizes="(min-width: 640px) 240px, 180px"
            className="object-cover"
          />
        </div>
        <h1
          id="creator-hero-title"
          className="mt-4 font-display text-[2.25rem] font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-6xl lg:text-[4.25rem]"
        >
          <span className="block">{t("titleBefore")}</span>
          <RotatingWord words={words} reduce={reduce} />
          <span className="block">{t("titleAfter")}</span>
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-7 text-foreground/70 sm:text-lg">{t("subtitle")}</p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/admin/login"
            className="group relative overflow-hidden rounded-full bg-primary px-7 py-3.5 text-sm font-bold text-primary-foreground shadow-[0_14px_32px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(110deg,transparent_30%,color-mix(in_oklab,white_35%,transparent)_50%,transparent_70%)] transition-transform duration-700 group-hover:translate-x-full" />
            <span className="relative">{t("cta")}</span>
          </Link>
          <a
            href="#creator-steps"
            className="rounded-full border border-foreground/15 bg-background/80 px-7 py-3.5 text-sm font-semibold text-foreground backdrop-blur-sm transition-colors hover:border-info/40 hover:bg-background hover:text-info sm:text-base"
          >
            {t("secondary")}
          </a>
        </div>

        {/* statistik dari data asli (GET /concerts); tidak tampil bila gagal/kosong */}
        <div className="mt-12 flex min-h-14 flex-wrap items-center justify-center gap-x-10 gap-y-4">
          {concerts.loading ? (
            <>
              <span className="h-12 w-36 animate-pulse rounded-lg bg-muted" />
              <span className="h-12 w-36 animate-pulse rounded-lg bg-muted" />
            </>
          ) : list.length > 0 ? (
            <>
              <div className="text-left">
                <p className="font-display text-3xl font-bold text-primary">{list.length.toLocaleString("id-ID")}</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{t("statEvents")}</p>
              </div>
              {venues > 0 && (
                <div className="text-left">
                  <p className="font-display text-3xl font-bold text-info">{venues.toLocaleString("id-ID")}</p>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">{t("statVenues")}</p>
                </div>
              )}
            </>
          ) : null}
        </div>

        {!reduce && (
          <p className="mt-10 flex items-center gap-2 text-xs text-muted-foreground max-lg:hidden">
            <MousePointer2 className="size-3.5" aria-hidden />
            {t("hint")}
          </p>
        )}
      </motion.div>
    </section>
  );
}
