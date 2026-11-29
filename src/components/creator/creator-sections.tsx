"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  BadgePercent,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Gift,
  Quote,
  ScanLine,
  Store,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { cn } from "@/lib/utils";

const CONTAINER = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotionSafe();
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={reduce ? { duration: 0 } : { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Pola kotak-kotak tipis di dalam kartu, memudar ke arah kiri atas. */
function GridPattern({ className }: { className?: string }) {
  const mask = "radial-gradient(120% 120% at 100% 100%, black 25%, transparent 75%)";
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", className)}
      style={{
        backgroundImage:
          "linear-gradient(color-mix(in oklab, var(--foreground) 7%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in oklab, var(--foreground) 7%, transparent) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    />
  );
}

/* ── Ilustrasi perangkat (dibangun dari elemen UI, tanpa gambar stok) ── */

function PhoneFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-[1.6rem] border-[5px] border-foreground bg-background p-2.5 shadow-[0_24px_48px_-20px_color-mix(in_oklab,var(--info)_55%,transparent)]", className)}>
      <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-foreground/80" />
      {children}
    </div>
  );
}

/** Kartu Wavy Gate: tablet dasbor check-in + ponsel pemindai QR. */
function GateIllustration() {
  const t = useTranslations("Creator.features.art");
  return (
    <div aria-hidden className="relative mx-auto h-56 w-full max-w-md sm:h-64">
      {/* tablet: dasbor kedatangan */}
      <div className="absolute bottom-0 left-0 w-[78%] rounded-2xl border-[5px] border-foreground bg-background p-3 shadow-[0_24px_48px_-24px_color-mix(in_oklab,var(--info)_55%,transparent)]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-foreground">{t("checkin")}</span>
          <span className="rounded-full bg-success/10 px-2 py-0.5 text-[9px] font-semibold text-success">{t("live")}</span>
        </div>
        <div className="mt-3 flex h-20 items-end gap-1.5 sm:h-24">
          {[30, 48, 40, 62, 55, 78, 70, 92].map((h, i) => (
            <span key={i} className="flex-1 rounded-t-sm bg-linear-to-t from-info/40 to-info" style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {["bg-info/15", "bg-primary/15", "bg-success/15"].map((c) => (
            <span key={c} className={cn("h-5 rounded-md", c)} />
          ))}
        </div>
      </div>
      {/* ponsel: pemindai QR */}
      <PhoneFrame className="absolute bottom-[-6px] right-0 w-[38%] min-w-[118px]">
        <div className="relative flex aspect-square items-center justify-center rounded-lg bg-foreground/90 p-3">
          <QRCodeSVG value="wavy-gate" size={64} bgColor="transparent" fgColor="var(--background)" className="size-full opacity-90" />
          <span className="absolute inset-x-2 top-1/2 h-0.5 rounded-full bg-primary shadow-[0_0_12px_var(--primary)]" />
        </div>
        <div className="mt-2 flex items-center justify-center gap-1 rounded-md bg-success/10 py-1 text-[9px] font-bold text-success">
          <CheckCircle2 className="size-3" />
          {t("valid")}
        </div>
      </PhoneFrame>
    </div>
  );
}

/** Kartu aplikasi Wavy: ponsel dengan e-ticket + QR. */
function AppIllustration() {
  const t = useTranslations("Creator.features.art");
  return (
    <div aria-hidden className="relative mx-auto flex h-56 w-full max-w-md items-end justify-center sm:h-64">
      <div className="absolute bottom-4 left-[8%] w-[34%] rotate-[-8deg] rounded-xl border border-border bg-background p-2.5 shadow-lg max-sm:hidden">
        <span className="block h-2 w-3/4 rounded-full bg-primary/25" />
        <span className="mt-1.5 block h-2 w-1/2 rounded-full bg-muted" />
        <span className="mt-3 block h-10 rounded-md bg-pastel-peach" />
      </div>
      <PhoneFrame className="relative w-[44%] min-w-[150px] max-w-[190px]">
        <div className="rounded-xl bg-linear-to-br from-primary to-info p-2.5 text-primary-foreground">
          <span className="text-[9px] font-semibold opacity-80">{t("eticket")}</span>
          <span className="mt-1 block h-2 w-3/4 rounded-full bg-primary-foreground/70" />
          <span className="mt-1 block h-1.5 w-1/2 rounded-full bg-primary-foreground/40" />
        </div>
        <div className="mt-2 flex justify-center rounded-lg border border-dashed border-border p-2">
          <QRCodeSVG value="wavy-ticket" size={88} bgColor="transparent" fgColor="var(--foreground)" className="h-auto w-full max-w-[96px]" />
        </div>
        <span className="mt-2 block rounded-md bg-info py-1 text-center text-[9px] font-bold text-info-foreground">{t("showQr")}</span>
      </PhoneFrame>
    </div>
  );
}

/* ── 3. Fitur unggulan (bento 4×4 di desktop) ── */
type Tone = "blue" | "yellow" | "green" | "peach";
const TONE_BG: Record<Tone, string> = {
  blue: "bg-pastel-blue",
  yellow: "bg-pastel-yellow",
  green: "bg-pastel-green",
  peach: "bg-pastel-peach",
};
const TONE_ICON: Record<Tone, string> = {
  blue: "text-info",
  yellow: "text-warning",
  green: "text-success",
  peach: "text-primary",
};

// Urutan = urutan baca di mobile; posisi `lg:` membentuk komposisi diagonal dua kartu besar.
const FEATURES: { key: string; tone: Tone; icon: LucideIcon; big?: boolean; place: string }[] = [
  { key: "gate", tone: "blue", icon: ScanLine, big: true, place: "lg:col-start-1 lg:col-span-2 lg:row-start-1 lg:row-span-2" },
  { key: "ticketbox", tone: "yellow", icon: Store, place: "lg:col-start-3 lg:row-start-1" },
  { key: "form", tone: "green", icon: ClipboardList, place: "lg:col-start-4 lg:row-start-1" },
  { key: "payout", tone: "yellow", icon: Wallet, place: "lg:col-start-3 lg:row-start-2" },
  { key: "payment", tone: "peach", icon: CreditCard, place: "lg:col-start-4 lg:row-start-2" },
  { key: "app", tone: "blue", icon: BookOpen, big: true, place: "lg:col-start-3 lg:col-span-2 lg:row-start-3 lg:row-span-2" },
  { key: "promo", tone: "yellow", icon: BadgePercent, place: "lg:col-start-1 lg:row-start-3" },
  { key: "monitor", tone: "peach", icon: BarChart3, place: "lg:col-start-2 lg:row-start-3" },
  { key: "partner", tone: "blue", icon: Gift, place: "lg:col-start-1 lg:row-start-4" },
  { key: "access", tone: "green", icon: UsersRound, place: "lg:col-start-2 lg:row-start-4" },
];

function FeatureCard({ k, tone, icon: Icon, big }: { k: string; tone: Tone; icon: LucideIcon; big?: boolean }) {
  const t = useTranslations("Creator.features.items");
  return (
    <article className={cn("relative flex h-full flex-col overflow-hidden rounded-xl p-5 sm:p-6", TONE_BG[tone])}>
      <GridPattern />
      {big ? (
        <>
          <div className="relative max-w-sm">
            <h3 className="font-display text-xl font-bold text-foreground sm:text-2xl">{t(`${k}.title`)}</h3>
            <p className="mt-2 text-sm leading-6 text-foreground/70 sm:text-base">{t(`${k}.body`)}</p>
          </div>
          <div className="relative mt-6 flex flex-1 items-end">{k === "gate" ? <GateIllustration /> : <AppIllustration />}</div>
        </>
      ) : (
        <>
          <span className={cn("relative flex size-11 items-center justify-center rounded-lg bg-background shadow-sm", TONE_ICON[tone])}>
            <Icon className="size-5" aria-hidden />
          </span>
          <h3 className="relative mt-4 font-display text-base font-bold leading-snug text-foreground sm:text-lg">{t(`${k}.title`)}</h3>
          <p className="relative mt-1.5 text-sm leading-6 text-foreground/70">{t(`${k}.body`)}</p>
        </>
      )}
    </article>
  );
}

// Titik bintang 12 sudut, dibulatkan supaya string SSR dan client identik (hindari hydration mismatch).
const STARBURST_POINTS = Array.from({ length: 24 }, (_, i) => {
  const r = i % 2 === 0 ? 50 : 34;
  const a = (Math.PI * i) / 12;
  return `${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

/** Bintang bergerigi oranye (dekorasi banner guidebook). */
function Starburst({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={cn("pointer-events-none absolute text-starburst", className)}>
      <polygon points={STARBURST_POINTS} fill="currentColor" />
    </svg>
  );
}

function GuidebookBanner() {
  const t = useTranslations("Creator.guide");
  return (
    <div className="relative mt-6 overflow-hidden rounded-xl bg-pastel-blue">
      <GridPattern />
      <Starburst className="-left-6 -top-6 size-20 opacity-90" />
      <Starburst className="bottom-6 right-[8%] size-10 max-md:hidden" />
      <Starburst className="right-[38%] top-5 size-6 max-md:hidden" />
      <div className="relative grid items-center gap-6 px-5 py-8 sm:px-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:py-10">
        {/* ilustrasi buku panduan + dasbor */}
        <div aria-hidden className="relative mx-auto h-44 w-full max-w-xs sm:h-52">
          <div className="absolute bottom-0 left-[6%] w-[62%] rotate-[-6deg] rounded-lg bg-linear-to-br from-info to-primary-glow p-4 text-primary-foreground shadow-[0_24px_40px_-20px_color-mix(in_oklab,var(--info)_70%,transparent)]">
            <BookOpen className="size-7" />
            <span className="mt-6 block h-2 w-4/5 rounded-full bg-primary-foreground/80" />
            <span className="mt-1.5 block h-2 w-3/5 rounded-full bg-primary-foreground/50" />
            <span className="mt-6 block h-1.5 w-2/5 rounded-full bg-primary-foreground/40" />
          </div>
          <div className="absolute right-0 top-2 w-[58%] rounded-lg border border-border bg-background p-3 shadow-lg">
            <span className="block h-2 w-1/2 rounded-full bg-foreground/70" />
            <div className="mt-3 flex h-14 items-end gap-1">
              {[40, 64, 52, 80, 70, 96].map((h, i) => (
                <span key={i} className="flex-1 rounded-t-sm bg-primary/70" style={{ height: `${h}%` }} />
              ))}
            </div>
            <span className="mt-2 block h-1.5 w-3/4 rounded-full bg-muted" />
          </div>
        </div>
        <div className="text-center md:text-left">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-info">{t("eyebrow")}</p>
          <h3 className="mt-2 font-display text-xl font-bold leading-snug text-foreground sm:text-[1.75rem] sm:leading-tight">{t("title")}</h3>
          <Link
            href="/creator/pricing"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-info px-5 py-3 text-sm font-bold text-info-foreground shadow-[0_12px_28px_-14px_var(--info)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
          >
            {t("button")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

export function CreatorFeatures() {
  const t = useTranslations("Creator.features");
  return (
    <section aria-labelledby="creator-features-title" className="bg-background py-12 sm:py-16">
      <div className={CONTAINER}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-primary">{t("eyebrow")}</p>
          <h2 id="creator-features-title" className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl sm:leading-tight">
            {t("title")}
          </h2>
        </div>
        <div className="mt-8 grid gap-4 sm:mt-10 md:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[repeat(4,minmax(188px,auto))]">
          {FEATURES.map(({ key, tone, icon, big, place }, i) => (
            <Reveal key={key} delay={(i % 4) * 0.05} className={cn(big && "md:col-span-2", place)}>
              <FeatureCard k={key} tone={tone} icon={icon} big={big} />
            </Reveal>
          ))}
        </div>
        <Reveal>
          <GuidebookBanner />
        </Reveal>
      </div>
    </section>
  );
}

/* ── 4. Testimoni event creator ── */
type Testimonial = { quote: string; name: string; role: string; event: string };

export function CreatorTestimonials() {
  const t = useTranslations("Creator.testimonials");
  const items = t.raw("items") as Testimonial[];
  return (
    <section aria-labelledby="creator-testimonials-title" className="bg-surface py-12 sm:py-16">
      <div className={CONTAINER}>
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="creator-testimonials-title" className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl sm:leading-tight">
            {t("title")}
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">{t("subtitle")}</p>
        </div>
        <ul className="mt-8 grid gap-4 sm:mt-10 md:grid-cols-3 lg:gap-6">
          {items.map((it, i) => (
            <li key={it.name} className="flex">
              <Reveal delay={i * 0.07} className="flex w-full">
                <figure className="flex w-full flex-col rounded-xl border border-border bg-card p-6">
                  <Quote className="size-9 fill-info text-info" aria-hidden />
                  <blockquote className="mt-4 flex-1 text-sm leading-7 text-foreground/80 sm:text-base">“{it.quote}”</blockquote>
                  <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5">
                    <span
                      aria-hidden
                      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-info font-display text-base font-bold text-primary-foreground"
                    >
                      {it.name
                        .split(" ")
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold text-foreground">{it.name}</span>
                      <span className="block text-sm text-muted-foreground">{it.role}</span>
                      <span className="block truncate text-sm font-semibold text-info">{it.event}</span>
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── 5. CTA penutup: warna Wavy saja (soft blue, navy, aksen pink & biru), tanpa gambar/overlay ── */
export function CreatorCta() {
  const t = useTranslations("Creator.cta");
  return (
    <section className="bg-background py-12 sm:py-16">
      <div className={CONTAINER}>
        <Reveal>
          <div className="relative overflow-hidden rounded-xl border border-info/15 bg-info-subtle px-6 py-12 text-center sm:px-12 sm:py-16">
            {/* dekorasi kecil: titik pink & biru di sudut */}
            <span aria-hidden className="pointer-events-none absolute left-6 top-6 size-3 rounded-full bg-primary sm:left-10 sm:top-8" />
            <span aria-hidden className="pointer-events-none absolute left-11 top-10 size-2 rounded-full bg-info sm:left-16 sm:top-12" />
            <span aria-hidden className="pointer-events-none absolute bottom-6 right-6 size-3 rounded-full bg-info sm:bottom-8 sm:right-10" />
            <span aria-hidden className="pointer-events-none absolute bottom-10 right-11 size-2 rounded-full bg-primary sm:bottom-12 sm:right-16" />
            <span aria-hidden className="mx-auto block h-1 w-12 rounded-full bg-primary" />
            <h2 className="relative mt-5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">{t("title")}</h2>
            <p className="relative mt-3 font-medium text-info">{t("subtitle")}</p>
            <Link
              href="/creator/register"
              className="relative mt-8 inline-flex rounded-lg bg-primary px-7 py-3.5 text-sm font-bold text-primary-foreground shadow-[0_14px_32px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
            >
              {t("button")}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
