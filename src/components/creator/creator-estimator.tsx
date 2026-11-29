"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Calculator, Ticket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { WAVY_SERVICE_FEE, calcServiceFee, formatPercent, formatRupiah } from "@/lib/service-fee";

const EXAMPLE = { price: 50_000, qty: 100 };

/** Section kalkulator pendapatan: kiri judul + CTA ke /creator/pricing, kanan kartu contoh perhitungan. */
export function CreatorEstimator() {
  const t = useTranslations("Creator.estimator");
  const reduce = useReducedMotionSafe();
  const { ticketSales, fee, net } = calcServiceFee(EXAMPLE.price * EXAMPLE.qty, "creator");

  return (
    <section aria-labelledby="creator-estimator-title" className="relative overflow-x-clip bg-background py-12 sm:py-16">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16 lg:px-8">
        {/* kiri: judul, deskripsi, CTA */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={reduce ? { duration: 0 } : { duration: 0.45 }}
        >
          <h2 id="creator-estimator-title" className="font-display text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-[2.5rem]">
            {t.rich("title", { accent: (chunks) => <span className="text-primary">{chunks}</span> })}
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-muted-foreground">{t("subtitle")}</p>
          <Link
            href="/creator/pricing"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
          >
            <Calculator className="size-4.5" aria-hidden />
            {t("tryButton")}
          </Link>
        </motion.div>

        {/* kanan: kartu contoh perhitungan */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={reduce ? { duration: 0 } : { duration: 0.5, delay: 0.08 }}
          className="rounded-2xl border border-border bg-card p-5 shadow-[0_24px_60px_-36px_color-mix(in_oklab,var(--foreground)_40%,transparent)] sm:p-7"
        >
          <h3 className="font-display text-lg font-bold text-foreground sm:text-xl">{t("exampleTitle")}</h3>

          {/* kartu kategori tiket */}
          <div className="mt-5 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Ticket className="size-5" aria-hidden />
              </span>
              <p className="font-semibold text-foreground">{t("categoryName")}</p>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{t("price")}</dt>
                <dd className="mt-1 truncate font-mono text-lg font-bold text-foreground sm:text-xl">{formatRupiah(EXAMPLE.price)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{t("quantity")}</dt>
                <dd className="mt-1 truncate font-mono text-lg font-bold text-foreground sm:text-xl">{EXAMPLE.qty.toLocaleString("id-ID")}</dd>
              </div>
            </dl>
          </div>

          {/* ringkasan */}
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("totalSales")}</dt>
              <dd className="font-mono font-bold text-foreground">{formatRupiah(ticketSales)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">
                {t("serviceFee", { rate: formatPercent(WAVY_SERVICE_FEE.rate) })}
                {WAVY_SERVICE_FEE.minimum > 0 && (
                  <span className="block text-xs text-info">{t("minimumNote", { min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}</span>
                )}
              </dt>
              <dd className="flex items-center gap-2">
                {WAVY_SERVICE_FEE.rate === 0 && WAVY_SERVICE_FEE.minimum === 0 && (
                  <span className="rounded-full bg-info-subtle px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-info">
                    {t("free")}
                  </span>
                )}
                <span className="font-mono font-bold text-foreground">-{formatRupiah(fee)}</span>
              </dd>
            </div>
          </dl>

          <p className="mt-5 border-t border-dashed border-border pt-4 text-xs font-medium leading-5 text-muted-foreground sm:text-sm">
            {t("feeNote", { rate: formatPercent(WAVY_SERVICE_FEE.rate), min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/20 bg-success/8 px-4 py-4 sm:px-5">
            <span className="text-sm font-semibold text-foreground">{t("net")}</span>
            <span className="break-all font-mono text-xl font-extrabold text-success sm:text-2xl">{formatRupiah(net)}</span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
