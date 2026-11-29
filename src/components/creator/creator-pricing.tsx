"use client";

import { useId, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Calculator, CreditCard, Info, Layers, Plus, QrCode, Receipt, Ticket, Trash2, Wallet, Building2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { PAYMENT_METHOD_GROUPS, WAVY_SERVICE_FEE, calcServiceFee, formatPercent, formatRupiah, type FeeModel } from "@/lib/service-fee";
import { cn } from "@/lib/utils";

const CONTAINER = "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8";
const MAX_CATEGORIES = 10;
const GROUP_ICON = { qris: QrCode, virtualAccount: Building2, ewallet: Wallet, card: CreditCard } as const;
const isFree = WAVY_SERVICE_FEE.rate === 0 && WAVY_SERVICE_FEE.minimum === 0;

const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const num = (v: string) => Number(v || 0);

/* ── Banner ── */
export function PricingBanner() {
  const t = useTranslations("Creator.pricing.banner");
  return (
    <section
      className="relative overflow-hidden border-b border-border"
      style={{
        backgroundColor: "var(--background)",
        backgroundImage:
          "radial-gradient(45% 90% at 0% 0%, color-mix(in oklab, var(--primary) 14%, transparent), transparent 70%), radial-gradient(45% 90% at 100% 100%, color-mix(in oklab, var(--info) 14%, transparent), transparent 70%)",
      }}
    >
      <div className={cn(CONTAINER, "flex flex-col gap-8 py-10 sm:py-14 md:flex-row md:items-center md:justify-between")}>
        <div className="max-w-xl">
          <Link href="/creator" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary">
            <ArrowLeft className="size-4" aria-hidden />
            {t("back")}
          </Link>
          <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight text-foreground sm:text-[2.75rem]">
            {t.rich("title", { accent: (chunks) => <span className="bg-linear-to-r from-primary to-info bg-clip-text text-transparent">{chunks}</span> })}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground sm:text-lg">{t("subtitle")}</p>
        </div>
        <div className="relative aspect-[2.2/1] w-[200px] shrink-0 overflow-hidden max-md:hidden lg:w-[260px]">
          <Image src="/images/banner/wavy-creator.png" alt={t("logoAlt")} fill priority sizes="260px" className="object-cover" />
        </div>
      </div>
    </section>
  );
}

/* ── Biaya layanan tiket ── */
export function PricingFees() {
  const t = useTranslations("Creator.pricing.fees");
  const rate = formatPercent(WAVY_SERVICE_FEE.rate);
  return (
    <section aria-labelledby="pricing-fees-title" className="bg-background py-12 sm:py-16">
      <div className={CONTAINER}>
        <h2 id="pricing-fees-title" className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("title")}</h2>
        <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">{t("subtitle")}</p>

        <div className="mt-8 overflow-hidden rounded-2xl border border-border bg-card">
          {/* kepala tabel (md+) */}
          <div className="grid grid-cols-[1.4fr_1fr_0.8fr] gap-4 border-b border-border bg-surface px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.15em] text-muted-foreground max-md:hidden">
            <span>{t("colMethod")}</span>
            <span>{t("colChannels")}</span>
            <span className="text-right">{t("colFee")}</span>
          </div>
          <ul className="divide-y divide-border">
            {PAYMENT_METHOD_GROUPS.map(({ key, methods }) => {
              const Icon = GROUP_ICON[key];
              return (
                <li key={key} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-4 md:grid-cols-[1.4fr_1fr_0.8fr]">
                  <span className="flex items-center gap-3 font-semibold text-foreground">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-info-subtle text-info">
                      <Icon className="size-4.5" aria-hidden />
                    </span>
                    {t(`groups.${key}`)}
                  </span>
                  <span className="col-start-1 row-start-2 pl-12 text-sm text-muted-foreground md:col-start-2 md:row-start-1 md:pl-0">{methods.join(", ")}</span>
                  <span className="row-span-2 flex items-center justify-end gap-2 md:col-start-3 md:row-span-1">
                    {isFree && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">{t("free")}</span>
                    )}
                    <span className="font-mono text-base font-bold text-foreground">{rate}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-5 py-3 text-sm">
            <span className="text-muted-foreground">{t("minimum")}</span>
            <span className="font-mono font-bold text-foreground">{formatRupiah(WAVY_SERVICE_FEE.minimum)}</span>
          </div>
        </div>

        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {(["transaction", "tax", "payout"] as const).map((k) => (
            <li key={k} className="flex gap-3 rounded-xl border border-border bg-surface p-4 text-sm leading-6 text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
              <span>
                <span className="block font-semibold text-foreground">{t(`notes.${k}.title`)}</span>
                {t(`notes.${k}.body`, { rate, min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}
              </span>
            </li>
          ))}
        </ul>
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

  const update = (id: number, patch: Partial<Category>) => setCats((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const add = () =>
    setCats((cs) => (cs.length >= MAX_CATEGORIES ? cs : [...cs, { id: Math.max(0, ...cs.map((c) => c.id)) + 1, name: "", price: "", qty: "" }]));
  const remove = (id: number) => setCats((cs) => (cs.length > 1 ? cs.filter((c) => c.id !== id) : cs));

  const totalTickets = cats.reduce((s, c) => s + num(c.qty), 0);
  const sales = cats.reduce((s, c) => s + num(c.price) * num(c.qty), 0);
  const b = calcServiceFee(sales, model);
  const rate = formatPercent(WAVY_SERVICE_FEE.rate);
  const catName = (c: Category, i: number) => c.name.trim() || t("defaultName", { n: i + 1 });

  const input =
    "w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20";

  return (
    <section aria-labelledby="pricing-calc-title" className="bg-surface py-12 sm:py-16">
      <div className={CONTAINER}>
        <h2 id="pricing-calc-title" className="flex items-center gap-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          <Calculator className="size-6 text-primary" aria-hidden />
          {t("title")}
        </h2>
        <p className="mt-2 max-w-2xl text-base leading-7 text-muted-foreground">{t("subtitle")}</p>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          {/* kiri: kategori tiket */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-foreground">{t("categoriesTitle")}</h3>
              <button
                type="button"
                onClick={add}
                disabled={cats.length >= MAX_CATEGORIES}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3.5 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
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
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Ticket className="size-4.5" aria-hidden />
                      </span>
                      <label className="sr-only" htmlFor={`${uid}-n-${c.id}`}>
                        {t("name")}
                      </label>
                      <input
                        id={`${uid}-n-${c.id}`}
                        value={c.name}
                        maxLength={40}
                        placeholder={t("defaultName", { n: i + 1 })}
                        onChange={(e) => update(c.id, { name: e.target.value })}
                        className={cn(input, "font-semibold")}
                      />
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
          </div>

          {/* kanan: rincian pendapatan */}
          <div className="rounded-2xl border border-border bg-card p-4 sm:p-6 lg:sticky lg:top-24">
            <h3 className="font-display text-lg font-bold text-foreground">{t("breakdownTitle")}</h3>

            <fieldset className="mt-4">
              <legend className="text-xs font-medium text-muted-foreground">{t("modelLabel")}</legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {(["creator", "customer"] as const).map((m) => (
                  <label
                    key={m}
                    className={cn(
                      "flex cursor-pointer gap-2.5 rounded-xl border p-3 text-sm transition-colors",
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

            <dl className="mt-5 space-y-3 text-sm" aria-live="polite">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{t("gmv")}</dt>
                <dd className="font-mono font-bold text-foreground">{formatRupiah(b.ticketSales)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{t("fee", { rate })}</dt>
                <dd className="flex items-center gap-2">
                  {isFree && <span className="rounded-full bg-info-subtle px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-info">{t("free")}</span>}
                  <span className="font-mono font-bold text-foreground">
                    {model === "creator" ? "-" : "+"}
                    {formatRupiah(b.fee)}
                  </span>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{t("minimum")}</dt>
                <dd className="font-mono text-foreground">
                  {WAVY_SERVICE_FEE.minimum > 0 ? formatRupiah(WAVY_SERVICE_FEE.minimum) : t("notApplicable")}
                  {b.minimumApplied && <span className="ml-1 text-xs text-info">({t("applied")})</span>}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-dashed border-border pt-3">
                <dt className="text-muted-foreground">{t("buyerPays")}</dt>
                <dd className="font-mono font-bold text-foreground">{formatRupiah(b.buyerPays)}</dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl border border-primary/15 bg-linear-to-r from-primary/8 to-info/10 p-4">
              <p className="text-sm font-semibold text-foreground">{t("net")}</p>
              <p className="mt-1 break-all font-mono text-2xl font-extrabold text-primary sm:text-3xl">{formatRupiah(b.net)}</p>
            </div>

            <p className="mt-4 flex gap-2 text-xs leading-5 text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden />
              {t(`how.${model}`, { rate })}
            </p>
          </div>
        </div>

        {/* summary */}
        <div className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
            <Receipt className="size-5 text-info" aria-hidden />
            {t("summaryTitle")}
          </h3>
          <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { icon: Layers, label: t("sumCategories"), value: cats.length.toLocaleString("id-ID"), tone: "info" },
              { icon: Ticket, label: t("sumTickets"), value: totalTickets.toLocaleString("id-ID"), tone: "primary" },
              { icon: Receipt, label: t("sumFee"), value: `${rate} · ${formatRupiah(b.fee)}`, tone: "info" },
              { icon: Wallet, label: t("net"), value: formatRupiah(b.net), tone: "primary" },
            ].map(({ icon: Icon, label, value, tone }) => (
              <div key={label} className={cn("rounded-xl p-4", tone === "primary" ? "bg-primary/5" : "bg-info-subtle")}>
                <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Icon className={cn("size-3.5", tone === "primary" ? "text-primary" : "text-info")} aria-hidden />
                  {label}
                </dt>
                <dd className="mt-1.5 break-all font-mono text-base font-bold text-foreground sm:text-lg">{value}</dd>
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

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="text-muted-foreground">{t("ctaText")}</p>
          <Link
            href="/admin/login"
            className="inline-flex rounded-full bg-primary px-7 py-3 text-sm font-bold text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
          >
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}
