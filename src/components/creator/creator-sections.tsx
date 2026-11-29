"use client";

import { useId, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { BarChart3, ChevronDown, CreditCard, QrCode, SlidersHorizontal, Ticket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { cn } from "@/lib/utils";

const CONTAINER = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

function SectionHeading({ title, subtitle, center = false }: { title: string; subtitle?: string; center?: boolean }) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[2rem] sm:leading-10">{title}</h2>
      {subtitle && <p className="mt-3 text-base leading-7 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

function Reveal({ children, className, delay = 0, as = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const reduce = useReducedMotionSafe();
  const props = {
    initial: { opacity: 0, y: 20 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.25 },
    transition: reduce ? { duration: 0 } : { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] as const },
    className,
  };
  return as === "li" ? <motion.li {...props}>{children}</motion.li> : <motion.div {...props}>{children}</motion.div>;
}

/* ── 3. Fitur (bento 4×2: satu modul besar 2×2 + empat modul kecil) ── */
const FEATURES = [
  { key: "dashboard", icon: BarChart3, span: "md:col-span-2 md:row-span-2" },
  { key: "tickets", icon: Ticket, span: "" },
  { key: "payment", icon: CreditCard, span: "" },
  { key: "scan", icon: QrCode, span: "" },
  { key: "sales", icon: SlidersHorizontal, span: "" },
] as const;

export function CreatorFeatures() {
  const t = useTranslations("Creator.features");
  return (
    <section aria-labelledby="creator-features-title" className="bg-background py-16 sm:py-20">
      <div className={CONTAINER}>
        <div id="creator-features-title">
          <SectionHeading title={t("title")} subtitle={t("subtitle")} />
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 md:grid-cols-4 md:grid-rows-2">
          {FEATURES.map(({ key, icon: Icon, span }, i) => {
            const big = i === 0;
            return (
              <Reveal key={key} delay={i * 0.05} className={cn("flex", span, !big && "md:col-span-1")}>
                <article
                  className={cn(
                    "group flex w-full flex-col rounded-xl border p-5 transition-[border-color,translate] duration-200 motion-safe:hover:-translate-y-0.5 sm:p-6",
                    big
                      ? "relative overflow-hidden border-transparent bg-stage text-primary-foreground"
                      : "border-border bg-surface hover:border-primary/30",
                  )}
                >
                  {big && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full opacity-60 blur-3xl"
                      style={{ background: "radial-gradient(closest-side, var(--primary-glow), transparent)" }}
                    />
                  )}
                  <span
                    className={cn(
                      "relative flex size-11 items-center justify-center rounded-lg",
                      big ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className={cn("relative mt-5 font-display font-bold", big ? "text-2xl sm:text-3xl" : "text-lg")}>{t(`items.${key}.title`)}</h3>
                  <p className={cn("relative mt-2 text-sm leading-6", big ? "max-w-md text-primary-foreground/75 sm:text-base sm:leading-7" : "text-muted-foreground")}>
                    {t(`items.${key}.body`)}
                  </p>
                  {big && (
                    <div aria-hidden className="relative mt-auto flex h-28 items-end gap-2 pt-8 sm:h-40">
                      {[38, 55, 46, 70, 62, 84, 100].map((h, n) => (
                        <span
                          key={n}
                          className="flex-1 rounded-t-md bg-linear-to-t from-primary/40 to-primary transition-[height] duration-500"
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  )}
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── 4. Langkah memulai ── */
export function CreatorSteps() {
  const t = useTranslations("Creator.steps");
  const items = t.raw("items") as { title: string; body: string }[];
  return (
    <section id="creator-steps" aria-labelledby="creator-steps-title" className="scroll-mt-24 bg-surface py-16 sm:py-20">
      <div className={CONTAINER}>
        <div id="creator-steps-title">
          <SectionHeading title={t("title")} />
        </div>
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((s, i) => (
            <Reveal as="li" key={i} delay={i * 0.07} className="flex">
              <div className="relative flex w-full flex-col rounded-xl border border-border bg-card p-5 sm:p-6">
                <span className="font-mono text-sm font-semibold text-primary">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 font-display text-lg font-bold text-foreground">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{s.body}</p>
                {i < items.length - 1 && (
                  <span aria-hidden className="absolute -right-3 top-1/2 hidden h-px w-6 bg-border lg:block" />
                )}
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── 5. FAQ ── */
export function CreatorFaq() {
  const t = useTranslations("Creator.faq");
  const items = t.raw("items") as { q: string; a: string }[];
  const [open, setOpen] = useState<number | null>(0);
  const uid = useId();
  return (
    <section aria-labelledby="creator-faq-title" className="bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div id="creator-faq-title">
          <SectionHeading title={t("title")} center />
        </div>
        <div className="mt-10 divide-y divide-border rounded-xl border border-border">
          {items.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={i}>
                <h3>
                  <button
                    type="button"
                    id={`${uid}-q-${i}`}
                    aria-expanded={isOpen}
                    aria-controls={`${uid}-a-${i}`}
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left text-sm font-semibold text-foreground transition-colors hover:text-primary sm:px-5 sm:text-base"
                  >
                    {f.q}
                    <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200", isOpen && "rotate-180 text-primary")} aria-hidden />
                  </button>
                </h3>
                <div
                  id={`${uid}-a-${i}`}
                  role="region"
                  aria-labelledby={`${uid}-q-${i}`}
                  className={cn("grid transition-[grid-template-rows] duration-200", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
                >
                  <p className="overflow-hidden px-4 text-sm leading-6 text-muted-foreground sm:px-5">
                    <span className="block pb-4">{f.a}</span>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ── 6. CTA penutup ── */
export function CreatorCta() {
  const t = useTranslations("Creator.cta");
  return (
    <section className="bg-background pb-16 sm:pb-20">
      <div className={CONTAINER}>
        <Reveal>
          <div className="relative overflow-hidden rounded-xl bg-stage px-6 py-12 text-center text-primary-foreground sm:px-12 sm:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: "radial-gradient(60% 120% at 50% 0%, color-mix(in oklab, var(--primary) 35%, transparent), transparent 70%)" }}
            />
            <h2 className="relative font-display text-2xl font-bold tracking-tight sm:text-4xl">{t("title")}</h2>
            <p className="relative mt-3 text-primary-foreground/75">{t("subtitle")}</p>
            <Link
              href="/admin/login"
              className="relative mt-8 inline-flex rounded-full bg-primary px-7 py-3.5 text-sm font-bold text-primary-foreground shadow-[0_14px_32px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
            >
              {t("button")}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
