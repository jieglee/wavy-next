"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { Calculator, CheckCircle2, Info, Layers, Plus, Receipt, Ticket, Trash2 } from "lucide-react";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { WAVY_SERVICE_FEE, calcServiceFee, formatPercent, formatRupiah, type FeeModel } from "@/lib/service-fee";
import { cn } from "@/lib/utils";

const CONTAINER = "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8";
const MAX_CATEGORIES = 10;
const isFree = WAVY_SERVICE_FEE.rate === 0 && WAVY_SERVICE_FEE.minimum === 0;
/** Metode pembayaran yang ditampilkan di tabel biaya (biayanya sama untuk semua metode). */
const PAYMENT_METHODS = ["GoPay", "GoPay Later", "ShopeePay", "Shopee PayLater", "LinkAja", "Credit Card", "VA BCA", "Indomaret", "Bank Transfer"] as const;

const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const num = (v: string) => Number(v || 0);

/* ── Banner: satu-satunya bagian yang memakai gambar latar gelombang pink-biru ── */
export function PricingBanner() {
  const t = useTranslations("Creator.pricing.banner");
  return (
    <section
      className="relative isolate overflow-hidden border-b border-border bg-background bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: "url(/images/banner/background-creator-pricing.png)" }}
    >
      {/* overlay tipis di sisi teks supaya judul & deskripsi tetap terbaca; terbatas di dalam hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "linear-gradient(90deg, color-mix(in oklab, var(--background) 55%, transparent), color-mix(in oklab, var(--background) 10%, transparent) 70%)" }}
      />
      <div className={cn(CONTAINER, "flex flex-col gap-6 py-10 sm:py-14 md:flex-row md:items-center md:justify-between")}>
        <div className="max-w-xl">
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-[2.75rem]">
            {t.rich("title", { accent: (chunks) => <span className="bg-linear-to-r from-primary to-info bg-clip-text text-transparent">{chunks}</span> })}
          </h1>
          <p className="mt-3 text-base leading-7 text-foreground/70 sm:text-lg">{t("subtitle")}</p>
        </div>
        <div className="relative aspect-[2.2/1] w-[200px] shrink-0 overflow-hidden max-md:hidden lg:w-[260px]">
          <Image src="/images/banner/wavy-creator.png" alt={t("logoAlt")} fill priority sizes="260px" className="object-cover" />
        </div>
      </div>
    </section>
  );
}

/* ── Biaya layanan tiket: kiri tabel metode & biaya, kanan penjelasan ── */
export function PricingFees() {
  const t = useTranslations("Creator.pricing.fees");
  const rate = formatPercent(WAVY_SERVICE_FEE.rate);
  return (
    <section aria-labelledby="pricing-fees-title" className="bg-background py-10 sm:py-14">
      <div className={CONTAINER}>
        <h2 id="pricing-fees-title" className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("title")}</h2>

        <div className="mt-6 grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          {/* kiri: metode pembayaran & biaya */}
          <div className="border-border max-lg:border-b lg:border-r">
            <div className="grid border-b border-border bg-surface text-sm font-bold text-foreground sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <span className="px-5 py-3">{t("colMethod")}</span>
              <span className="border-l border-border px-5 py-3 max-sm:hidden">{t("colFee")}</span>
            </div>
            {/* mobile: metode di atas, biaya di bawah; sm+: dua kolom */}
            <div className="grid sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <ul className="flex flex-wrap content-start gap-2 p-5" aria-label={t("colMethod")}>
                {[...PAYMENT_METHODS, t("other")].map((m) => (
                  <li key={m} className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground sm:text-sm">
                    {m}
                  </li>
                ))}
              </ul>
              <div className="flex flex-col justify-center gap-1 border-border p-5 max-sm:border-t sm:border-l">
                <span className="text-xs font-bold text-muted-foreground sm:hidden">{t("colFee")}</span>
                {isFree && <span className="w-fit rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">{t("free")}</span>}
                <span className="font-mono text-xl font-extrabold text-primary sm:text-2xl">{rate}</span>
                <span className="text-sm font-semibold text-foreground">{t("feeFormula")}</span>
                {WAVY_SERVICE_FEE.minimum > 0 && (
                  <span className="mt-1 text-xs text-muted-foreground">{t("minimum", { min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}</span>
                )}
              </div>
            </div>
          </div>

          {/* kanan: penjelasan */}
          <div className="flex flex-col gap-4 p-5 text-sm leading-6 text-foreground/80 sm:p-6">
            <p className="font-semibold text-foreground">{t("explain")}</p>
            <ul className="space-y-2">
              {(["sales", "vat", "tax"] as const).map((k) => (
                <li key={k} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
                  <span>{t(`notes.${k}`)}</span>
                </li>
              ))}
            </ul>
            <p className="flex gap-2 rounded-lg bg-info-subtle p-3 text-foreground/80">
              <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
              {t("promo")}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Kalkulator ── */
type Category = { id: number; name: string; price: string; qty: string };

export function PricingCalculator() {
  const t = useTranslations("Creator.pricing.calc");
  const uid = useId();
  const reduce = useReducedMotionSafe();
  const [model, setModel] = useState<FeeModel>("creator");
  const [cats, setCats] = useState<Category[]>([{ id: 1, name: "", price: "50000", qty: "100" }]);
  const [flash, setFlash] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  const update = (id: number, patch: Partial<Category>) => setCats((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const add = () =>
    setCats((cs) => (cs.length >= MAX_CATEGORIES ? cs : [...cs, { id: Math.max(0, ...cs.map((c) => c.id)) + 1, name: "", price: "", qty: "" }]));
  const remove = (id: number) => setCats((cs) => (cs.length > 1 ? cs.filter((c) => c.id !== id) : cs));

  const totalTickets = cats.reduce((s, c) => s + num(c.qty), 0);
  const sales = cats.reduce((s, c) => s + num(c.price) * num(c.qty), 0);
  const b = calcServiceFee(sales, model);
  const rate = formatPercent(WAVY_SERVICE_FEE.rate);
  const catName = (c: Category, i: number) => c.name.trim() || t("defaultName", { n: i + 1 });

  // hasil selalu dihitung langsung; tombol membawa ke rincian (terutama di mobile) dan menyorot totalnya
  const showResult = () => {
    resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    setFlash((f) => f + 1);
  };

  const input =
    "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <section aria-labelledby="pricing-calc-title" className="bg-surface py-10 sm:py-14">
      <div className={CONTAINER}>
        <h2 id="pricing-calc-title" className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <Calculator className="size-6 text-primary" aria-hidden />
          {t("title")}
        </h2>
        <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">{t("subtitle")}</p>

        <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
          {/* kiri: kategori tiket + model biaya + tombol hitung */}
          <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-foreground">{t("categoriesTitle")}</h3>
              <button
                type="button"
                onClick={add}
                disabled={cats.length >= MAX_CATEGORIES}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="size-4" aria-hidden />
                {t("add")}
              </button>
            </div>

            <ul className="mt-5 space-y-4">
              <AnimatePresence initial={false}>
                {cats.map((c, i) => (
                  <motion.li
                    key={c.id}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden rounded-xl border border-border bg-surface p-4"
                  >
                    <div className="flex items-end gap-3">
                      <label className="min-w-0 flex-1 text-xs font-medium text-muted-foreground" htmlFor={`${uid}-n-${c.id}`}>
                        {t("name")}
                        <input
                          id={`${uid}-n-${c.id}`}
                          value={c.name}
                          maxLength={40}
                          placeholder={t("defaultName", { n: i + 1 })}
                          onChange={(e) => update(c.id, { name: e.target.value })}
                          className={cn(input, "mt-1.5 font-semibold")}
                        />
                      </label>
                      {cats.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(c.id)}
                          aria-label={t("remove", { name: catName(c, i) })}
                          className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      )}
                    </div>
                    <div className="mt-3 grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
                      <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-p-${c.id}`}>
                        {t("price")}
                        <span className="relative mt-1.5 block">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">Rp</span>
                          <input
                            id={`${uid}-p-${c.id}`}
                            inputMode="numeric"
                            placeholder="0"
                            value={c.price ? num(c.price).toLocaleString("id-ID") : ""}
                            onChange={(e) => update(c.id, { price: digits(e.target.value, 10) })}
                            className={cn(input, "pl-9 font-mono font-bold")}
                          />
                        </span>
                      </label>
                      <label className="text-xs font-medium text-muted-foreground" htmlFor={`${uid}-q-${c.id}`}>
                        {t("quantity")}
                        <input
                          id={`${uid}-q-${c.id}`}
                          inputMode="numeric"
                          placeholder="0"
                          value={c.qty ? num(c.qty).toLocaleString("id-ID") : ""}
                          onChange={(e) => update(c.id, { qty: digits(e.target.value, 6) })}
                          className={cn(input, "mt-1.5 font-mono font-bold")}
                        />
                      </label>
                    </div>
                    <p className="mt-3 flex justify-between border-t border-dashed border-border pt-3 text-xs text-muted-foreground">
                      <span>{t("subtotal")}</span>
                      <span className="font-mono font-semibold text-foreground">{formatRupiah(num(c.price) * num(c.qty))}</span>
                    </p>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            <fieldset className="mt-6">
              <legend className="font-display text-base font-bold text-foreground">{t("modelLabel")}</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(["creator", "customer"] as const).map((m) => (
                  <label
                    key={m}
                    className={cn(
                      "flex cursor-pointer gap-2.5 rounded-lg border p-3 text-sm transition-colors",
                      model === m ? "border-primary/40 bg-primary/5" : "border-border hover:border-info/40",
                    )}
                  >
                    <input type="radio" name={`${uid}-model`} value={m} checked={model === m} onChange={() => setModel(m)} className="mt-0.5 accent-[var(--primary)]" />
                    <span>
                      <span className="block font-semibold text-foreground">{t(`model.${m}.title`)}</span>
                      <span className="text-xs leading-5 text-muted-foreground">{t(`model.${m}.body`)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              onClick={showResult}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
            >
              <Calculator className="size-4.5" aria-hidden />
              {t("calculate")}
            </button>
          </div>

          {/* kanan: rincian pendapatan */}
          <div ref={resultRef} className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:p-6 lg:sticky lg:top-24">
            <h3 className="font-display text-lg font-bold text-foreground">{t("breakdownTitle")}</h3>

            <div className="mt-4 rounded-lg border border-info/20 bg-info-subtle p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Info className="size-4 text-info" aria-hidden />
                {t("commission.title")}
              </p>
              <p className="mt-1.5 text-sm leading-6 text-foreground/80">{t("commission.rate", { rate })}</p>
              {WAVY_SERVICE_FEE.minimum > 0 && (
                <p className="text-sm font-semibold leading-6 text-info">{t("commission.minimum", { min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}</p>
              )}
            </div>

            <dl className="mt-4 space-y-3 text-sm" aria-live="polite">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                <dt className="text-muted-foreground">{t("gmv")}</dt>
                <dd className="font-mono font-bold text-foreground">{formatRupiah(b.ticketSales)}</dd>
              </div>
              <div className="rounded-lg border border-border px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">{t("fee", { rate })}</dt>
                  <dd className="flex items-center gap-2">
                    {isFree && <span className="rounded-full bg-info-subtle px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-info">{t("free")}</span>}
                    <span className="whitespace-nowrap font-mono font-bold text-foreground">
                      {model === "creator" ? "-" : "+"}
                      {formatRupiah(b.fee)}
                    </span>
                  </dd>
                </div>
                {b.minimumApplied && <p className="mt-1 text-xs text-info">{t("minimumApplied", { min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}</p>}
                {model === "customer" && b.ticketSales > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">{t("buyerPays", { total: formatRupiah(b.buyerPays) })}</p>
                )}
              </div>
            </dl>

            <motion.div
              key={flash}
              initial={flash && !reduce ? { scale: 0.98 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 18 }}
              className="mt-4 rounded-xl border border-success/25 bg-success/8 p-4 sm:p-5"
            >
              <p className="text-sm font-bold text-success">{t("net")}</p>
              <p className="mt-1 break-all font-mono text-2xl font-extrabold text-success sm:text-3xl">{formatRupiah(b.net)}</p>
              <p className="mt-1 text-xs leading-5 text-success/90">{t(`netNote.${model}`)}</p>
            </motion.div>
          </div>
        </div>

        {/* ringkasan */}
        <dl className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { icon: Layers, label: t("sumCategories"), value: cats.length.toLocaleString("id-ID") },
            { icon: Ticket, label: t("sumTickets"), value: totalTickets.toLocaleString("id-ID") },
            { icon: Receipt, label: t("sumFee", { rate }), value: formatRupiah(b.fee) },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-info-subtle text-info">
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 break-all font-mono text-base font-bold text-foreground sm:text-lg">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          {t("summaryText", {
            categories: cats.length,
            tickets: totalTickets,
            sales: formatRupiah(b.ticketSales),
            buyer: formatRupiah(b.buyerPays),
            net: formatRupiah(b.net),
          })}
        </p>
      </div>
    </section>
  );
}
