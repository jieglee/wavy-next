"use client";

import { useId, useRef, useState } from "react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Calculator, RotateCcw, Ticket } from "lucide-react";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { cn } from "@/lib/utils";

/**
 * Biaya layanan Wavy. Sama dengan logika yang berlaku sekarang: detail order menampilkan biaya layanan
 * "Gratis" dan backend menagih harga × jumlah tiket tanpa potongan (lihat orders/[id] & payment.service).
 * Ubah di sini kalau kebijakan fee berubah.
 */
export const WAVY_SERVICE_FEE_RATE = 0;

const EXAMPLE = { price: "50000", qty: "100" };
const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const num = (v: string) => Number(v || 0);
const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

/** Section kalkulator pendapatan: kiri judul + CTA, kanan kartu contoh perhitungan yang bisa diubah. */
export function CreatorEstimator() {
  const t = useTranslations("Creator.estimator");
  const uid = useId();
  const reduce = useReducedMotionSafe();
  const cardRef = useRef<HTMLDivElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(EXAMPLE.price);
  const [qty, setQty] = useState(EXAMPLE.qty);

  const gross = num(price) * num(qty);
  const fee = Math.round(gross * WAVY_SERVICE_FEE_RATE);
  const net = gross - fee;

  const startEditing = () => {
    setEditing(true);
    cardRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    // fokus setelah input muncul
    requestAnimationFrame(() => priceRef.current?.select());
  };
  const reset = () => {
    setPrice(EXAMPLE.price);
    setQty(EXAMPLE.qty);
    setEditing(false);
  };

  const field =
    "w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-base font-bold text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <section aria-labelledby="creator-estimator-title" className="relative overflow-x-clip bg-background py-16 sm:py-24">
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
          <button
            type="button"
            onClick={startEditing}
            aria-controls={`${uid}-card`}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
          >
            <Calculator className="size-4.5" aria-hidden />
            {t("tryButton")}
          </button>
        </motion.div>

        {/* kanan: kartu contoh perhitungan */}
        <motion.div
          ref={cardRef}
          id={`${uid}-card`}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={reduce ? { duration: 0 } : { duration: 0.5, delay: 0.08 }}
          className="scroll-mt-28 rounded-2xl border border-border bg-card p-5 shadow-[0_24px_60px_-36px_color-mix(in_oklab,var(--foreground)_40%,transparent)] sm:p-7"
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold text-foreground sm:text-xl">{editing ? t("ownTitle") : t("exampleTitle")}</h3>
            {editing && (
              <button
                type="button"
                onClick={reset}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold text-info transition-colors hover:bg-info-subtle"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                {t("reset")}
              </button>
            )}
          </div>

          {/* kartu kategori tiket */}
          <div className={cn("mt-5 rounded-xl border p-4 transition-colors sm:p-5", editing ? "border-primary/30 bg-primary/5" : "border-border bg-surface")}>
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Ticket className="size-5" aria-hidden />
              </span>
              <p className="font-semibold text-foreground">{t("categoryName")}</p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <label htmlFor={editing ? `${uid}-price` : undefined} className="text-xs font-medium text-muted-foreground">
                  {t("price")}
                </label>
                {editing ? (
                  <span className="relative mt-1.5 block">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">Rp</span>
                    <input
                      ref={priceRef}
                      id={`${uid}-price`}
                      inputMode="numeric"
                      value={price ? num(price).toLocaleString("id-ID") : ""}
                      onChange={(e) => setPrice(digits(e.target.value, 10))}
                      className={cn(field, "pl-9")}
                    />
                  </span>
                ) : (
                  <p id={`${uid}-price`} className="mt-1 truncate font-mono text-lg font-bold text-foreground sm:text-xl">
                    {rupiah(num(price))}
                  </p>
                )}
              </div>
              <div className="min-w-0">
                <label htmlFor={editing ? `${uid}-qty` : undefined} className="text-xs font-medium text-muted-foreground">
                  {t("quantity")}
                </label>
                {editing ? (
                  <input
                    id={`${uid}-qty`}
                    inputMode="numeric"
                    value={qty}
                    onChange={(e) => setQty(digits(e.target.value, 6))}
                    className={cn(field, "mt-1.5")}
                  />
                ) : (
                  <p id={`${uid}-qty`} className="mt-1 truncate font-mono text-lg font-bold text-foreground sm:text-xl">
                    {num(qty).toLocaleString("id-ID")}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* ringkasan */}
          <dl className="mt-5 space-y-3 text-sm" aria-live="polite">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("totalSales")}</dt>
              <dd className="font-mono font-bold text-foreground">{rupiah(gross)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("serviceFee")}</dt>
              <dd className="flex items-center gap-2">
                {WAVY_SERVICE_FEE_RATE === 0 && (
                  <span className="rounded-full bg-info-subtle px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-info">
                    {t("free")}
                  </span>
                )}
                <span className="font-mono font-bold text-foreground">-{rupiah(fee)}</span>
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/15 bg-linear-to-r from-primary/8 to-info/10 px-4 py-4 sm:px-5">
            <span className="text-sm font-semibold text-foreground">{t("net")}</span>
            <span className="break-all font-mono text-xl font-extrabold text-primary sm:text-2xl">{rupiah(net)}</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">{t("note")}</p>
        </motion.div>
      </div>
    </section>
  );
}
