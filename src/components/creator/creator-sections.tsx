"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import Image from "next/image";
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
  Ticket,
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

/** Urutan foto wajib: Lulu → Lilo → Chiko (mengikuti urutan items). */
const TESTIMONIAL_AVATARS = [
  { src: "/images/banner/lulu.png", className: "" },
  { src: "/images/banner/lilo.png", className: "" },
  // PNG Chiko punya ruang kosong lebih banyak, jadi diperbesar agar tampak setara.
  { src: "/images/banner/chiko.png", className: "scale-125 origin-bottom-left" },
] as const;

export function CreatorTestimonials() {
  const t = useTranslations("Creator.testimonials");
  const items = t.raw("items") as Testimonial[];
  return (
    <section aria-labelledby="creator-testimonials-title" className="bg-white py-12 sm:py-16">
      <div className={CONTAINER}>
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="creator-testimonials-title" className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl sm:leading-tight">
            {t("title")}
          </h2>
          <p className="mt-3 text-base leading-7 text-muted-foreground">{t("subtitle")}</p>
        </div>
        <ul className="mt-10 grid grid-cols-1 gap-x-10 gap-y-12 sm:mt-12 md:grid-cols-2 lg:grid-cols-3 lg:gap-x-12">
          {items.map((it, i) => (
            <li key={it.name} className="flex min-w-0">
              <Reveal delay={i * 0.07} className="flex w-full">
                <figure className="flex w-full flex-col">
                  <Quote className="size-8 fill-info text-info" aria-hidden />
                  {TESTIMONIAL_AVATARS[i] && (
                    <Image
                      src={TESTIMONIAL_AVATARS[i].src}
                      alt=""
                      width={96}
                      height={96}
                      className={cn("mt-4 size-20 object-contain sm:size-24", TESTIMONIAL_AVATARS[i].className)}
                    />
                  )}
                  <blockquote className="mt-4 flex-1 text-base leading-7 text-foreground">{it.quote}</blockquote>
                  <figcaption className="mt-6">
                    <span aria-hidden className="block h-px w-full bg-info/40" />
                    <span className="mt-4 block font-bold text-foreground">{it.name}</span>
                    <span className="mt-0.5 block text-sm leading-6 text-foreground/70">
                      {it.role} · {it.event}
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

/* ── 5. CTA penutup (/creator saja): warna Wavy, tanpa gambar latar ── */
export function CreatorCta() {
  const t = useTranslations("Creator.cta");
  return (
    <section aria-labelledby="creator-cta-title" className="bg-background py-12 sm:py-16">
      <div className={CONTAINER}>
        <Reveal>
          <div
            className="relative isolate overflow-hidden rounded-2xl border border-border px-6 py-10 sm:px-10 sm:py-12 lg:px-14"
            style={{
              background:
                "linear-gradient(120deg, color-mix(in oklab, var(--primary) 7%, var(--background)) 0%, var(--background) 45%, color-mix(in oklab, var(--info) 9%, var(--background)) 100%)",
            }}
          >
            {/* satu cahaya lembut di belakang ilustrasi */}
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 top-1/2 -z-10 size-[28rem] -translate-y-1/2 rounded-full opacity-70 blur-3xl"
              style={{ background: "radial-gradient(closest-side, color-mix(in oklab, var(--info) 22%, transparent), color-mix(in oklab, var(--primary) 12%, transparent) 60%, transparent)" }}
            />
            <div className="grid items-center gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-10">
              <div className="text-center md:text-left">
                <p className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-background/80 px-3 py-1 text-xs font-semibold text-primary">
                  <span aria-hidden className="size-1.5 rounded-full bg-primary" />
                  {t("eyebrow")}
                </p>
                <h2 id="creator-cta-title" className="mt-4 font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-foreground sm:text-[2.5rem] sm:leading-[1.15]">
                  {t.rich("title", { accent: (chunks) => <span className="bg-linear-to-r from-primary to-info bg-clip-text text-transparent">{chunks}</span> })}
                </h2>
                <p className="mx-auto mt-3 max-w-md text-base leading-7 text-foreground/70 md:mx-0">{t("subtitle")}</p>
                <Link
                  href="/creator/register"
                  className="group mt-7 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground shadow-[0_14px_30px_-14px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
                >
                  {t("button")}
                  <ArrowRight className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
                </Link>
              </div>

              {/* visual: logo Wavy Creator dalam kartu putih + dua chip tiket kecil */}
              <div aria-hidden className="relative mx-auto w-full max-w-[19rem] max-md:hidden">
                <div className="relative rounded-2xl border border-border bg-background p-6 shadow-[0_24px_48px_-28px_color-mix(in_oklab,var(--info)_60%,transparent)]">
                  <div className="relative mx-auto aspect-[2.2/1] w-full overflow-hidden">
                    <Image src="/images/banner/wavy-creator.png" alt="" fill sizes="260px" className="object-cover" />
                  </div>
                  <div className="mt-4 flex gap-1.5">
                    <span className="h-1.5 w-14 rounded-full bg-primary" />
                    <span className="h-1.5 w-8 rounded-full bg-info" />
                    <span className="h-1.5 flex-1 rounded-full bg-muted" />
                  </div>
                </div>
                <span className="absolute -left-5 -top-4 flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-md -rotate-6">
                  <Ticket className="size-3.5" />
                  {t("chipTicket")}
                </span>
                <span className="absolute -bottom-4 -right-3 flex items-center gap-1.5 rounded-lg bg-info px-3 py-1.5 text-xs font-bold text-info-foreground shadow-md rotate-3">
                  <ScanLine className="size-3.5" />
                  {t("chipScan")}
                </span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
