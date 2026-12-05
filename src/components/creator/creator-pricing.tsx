"use client";

import { useId, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { TriangleAlert, BadgeCheck, Calculator, CheckCircle2, Info, Layers, Plus, Receipt, RefreshCw, Ticket, Trash2, TrendingUp } from "lucide-react";
import { useReducedMotionSafe } from "@/hooks/use-reduced-motion-safe";
import { WAVY_SERVICE_FEE, calcServiceFee, formatPercent, formatRupiah, type FeeBreakdown, type FeeModel } from "@/lib/service-fee";
import { cn } from "@/lib/utils";

const CONTAINER = "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8";
const MAX_CATEGORIES = 10;
const isFree = WAVY_SERVICE_FEE.rate === 0 && WAVY_SERVICE_FEE.minimum === 0;
/** Metode pembayaran yang ditampilkan di tabel biaya (biayanya sama untuk semua metode). */
const PAYMENT_METHODS = ["GoPay", "GoPay Later", "ShopeePay", "Shopee PayLater", "LinkAja", "Credit Card", "VA BCA", "Indomaret", "Bank Transfer"] as const;

const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
const num = (v: string) => Number(v || 0);
/** Rupiah dengan spasi ("Rp 18.900.000") khusus rincian pendapatan */
const rp = (n: number) => `Rp ${Math.round(Math.abs(n)).toLocaleString("id-ID")}`;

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
          {/* kiri: tabel metode pembayaran & biaya (header · isi · footer min. komisi), isi mengisi tinggi kolom */}
          <div role="table" aria-labelledby="pricing-fees-title" className="flex flex-col border-border max-lg:border-b lg:border-r">
            <div role="row" className="grid border-b border-border bg-surface text-xs font-bold uppercase tracking-wide text-muted-foreground sm:grid-cols-[minmax(0,1fr)_13rem]">
              <span role="columnheader" className="px-5 py-3">{t("colMethod")}</span>
              <span role="columnheader" className="border-l border-border px-5 py-3 max-sm:hidden">{t("colFee")}</span>
            </div>
            {/* mobile: metode di atas, biaya di bawah; sm+: dua kolom */}
            <div role="row" className="grid flex-1 sm:grid-cols-[minmax(0,1fr)_13rem]">
              <div role="cell" className="flex items-center p-4 sm:p-5">
                {/* 10 metode → 2 kolom × 5 baris, rata tanpa sisa */}
                <ul className="grid w-full grid-cols-2 gap-2" aria-label={t("colMethod")}>
                  {[...PAYMENT_METHODS, t("other")].map((m) => (
                    <li
                      key={m}
                      className="flex h-9 items-center justify-center whitespace-nowrap rounded-lg border border-border bg-surface px-2 text-center text-xs font-semibold text-foreground sm:text-[13px]"
                    >
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
              <div role="cell" className="flex flex-col items-center justify-center gap-0.5 border-border bg-primary/[0.03] p-5 text-center max-sm:border-t sm:border-l">
                <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground sm:hidden">{t("colFee")}</span>
                {isFree && <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-primary">{t("free")}</span>}
                <span className="font-mono text-3xl font-extrabold leading-tight text-primary">{rate}</span>
                <span className="text-sm font-semibold text-foreground">{t("feeFormula")}</span>
              </div>
            </div>
            {WAVY_SERVICE_FEE.minimum > 0 && (
              <div role="row" className="flex items-center justify-between gap-3 border-t border-border bg-surface px-5 py-3 text-sm">
                <span role="cell" className="text-muted-foreground">{t("minimumLabel")}</span>
                <span role="cell" className="font-mono font-bold text-foreground">{t("minimum", { min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}</span>
              </div>
            )}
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
/** Hasil "Hitung Pendapatan": dibekukan saat tombol ditekan, beserta input yang dipakai (untuk deteksi perubahan). */
type Calculated = { key: string; model: FeeModel; categories: number; tickets: number; b: FeeBreakdown };
const inputKey = (cats: Category[], model: FeeModel) => JSON.stringify([model, cats.map((c) => [c.price, c.qty])]);

export function PricingCalculator() {
  const t = useTranslations("Creator.pricing.calc");
  const uid = useId();
  const reduce = useReducedMotionSafe();
  const [model, setModel] = useState<FeeModel>("creator");
  const [cats, setCats] = useState<Category[]>([{ id: 1, name: "", price: "50000", qty: "100" }]);
  const [calc, setCalc] = useState<Calculated | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const update = (id: number, patch: Partial<Category>) => setCats((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const add = () =>
    setCats((cs) => (cs.length >= MAX_CATEGORIES ? cs : [...cs, { id: Math.max(0, ...cs.map((c) => c.id)) + 1, name: "", price: "", qty: "" }]));
  const remove = (id: number) => setCats((cs) => (cs.length > 1 ? cs.filter((c) => c.id !== id) : cs));

  const rate = formatPercent(WAVY_SERVICE_FEE.rate);
  const catName = (c: Category, i: number) => c.name.trim() || t("defaultName", { n: i + 1 });
  // hasil lama tetap terlihat tapi ditandai belum diperbarui bila harga/jumlah/model berubah
  const stale = calc !== null && calc.key !== inputKey(cats, model);
  const b = calc?.b;
  const outstanding = !!b && calc.model === "creator" && b.fee > b.ticketSales;

  // Hitung hanya saat tombol ditekan: GMV = harga × jumlah, komisi = MAX(3,5% × GMV, minimum)
  const calculate = () => {
    const bad = cats.findIndex((c) => !(num(c.price) > 0) || !(num(c.qty) > 0));
    if (bad !== -1) {
      setError(t("invalid", { name: catName(cats[bad], bad) }));
      return;
    }
    setError(null);
    const sales = cats.reduce((s, c) => s + num(c.price) * num(c.qty), 0);
    setCalc({
      key: inputKey(cats, model),
      model,
      categories: cats.length,
      tickets: cats.reduce((s, c) => s + num(c.qty), 0),
      b: calcServiceFee(sales, model),
    });
    // di mobile (rincian di bawah) tombol membawa ke rincian
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }));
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

        {/* satu kartu kalkulator (tidak sticky, tanpa animasi geser): kiri input, kanan rincian */}
        <div className="mt-6 grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-2">
          {/* kiri: kategori tiket + model biaya + tombol hitung */}
          <div className="border-border p-4 max-lg:border-b sm:p-6 lg:border-r">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold text-foreground">{t("categoriesTitle")}</h3>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground sm:text-sm">{t("addHint")}</p>
              </div>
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
                {cats.map((c, i) => (
                  <li key={c.id} className="rounded-xl border border-border bg-surface p-4">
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
                  </li>
                ))}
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

            {error && (
              <p role="alert" className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={calculate}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-[0_12px_28px_-12px_var(--primary)] transition-[filter,translate] hover:brightness-110 motion-safe:hover:-translate-y-0.5 sm:text-base"
            >
              <Calculator className="size-4.5" aria-hidden />
              {t("calculate")}
            </button>
          </div>

          {/* kanan: rincian pendapatan */}
          <div ref={resultRef} className="scroll-mt-24 p-4 sm:p-6" aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-foreground">{t("breakdownTitle")}</h3>
              {stale && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning">
                  <RefreshCw className="size-3.5" aria-hidden />
                  {t("stale")}
                </span>
              )}
            </div>

            {!b ? (
              // sebelum menghitung: hanya penjelasan sistem komisi
              <>
                <div className="mt-4 rounded-lg border border-info/20 bg-info-subtle p-4">
                  <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <Info className="size-4 text-info" aria-hidden />
                    {t("commission.title")}
                  </p>
                  <p className="mt-1.5 text-sm leading-6 text-foreground/80">{t("commission.rate", { rate })}</p>
                  {WAVY_SERVICE_FEE.minimum > 0 && (
                    <p className="text-sm font-bold leading-6 text-info">{t("commission.minimum", { min: formatRupiah(WAVY_SERVICE_FEE.minimum) })}</p>
                  )}
                </div>
                <p className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                  <Calculator className="size-4 shrink-0" aria-hidden />
                  {t("emptyHint")}
                </p>
              </>
            ) : (
              <div className={cn("transition-opacity", stale && "opacity-50")}>
                <div className="mt-4 rounded-lg border border-info/20 bg-info-subtle p-4">
                  <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <BadgeCheck className="size-4 text-info" aria-hidden />
                    {t("applied.title")}
                  </p>
                  <p className="mt-1.5 text-sm leading-6 text-foreground/80">{t("applied.body", { rate })}</p>
                </div>

                {b.minimumApplied && (
                  <div className="mt-3 rounded-lg border border-primary/25 bg-primary/5 p-4">
                    <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <TrendingUp className="size-4 text-primary" aria-hidden />
                      {t("minimumNotice.title")}
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-foreground/80">
                      {t("minimumNotice.body", { min: rp(WAVY_SERVICE_FEE.minimum) })}
                    </p>
                  </div>
                )}

                {outstanding && (
                  <div role="alert" className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
                    <p className="flex items-center gap-2 text-sm font-bold text-destructive">
                      <TriangleAlert className="size-4" aria-hidden />
                      {t("exceeds.title")}
                    </p>
                    <p className="mt-1.5 text-sm leading-6 text-foreground/80">{t("exceeds.body")}</p>
                  </div>
                )}

                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3">
                    <dt className="text-foreground">{t("gmv")}</dt>
                    <dd className="font-mono font-bold text-foreground">{rp(b.ticketSales)}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-border px-4 py-3">
                    <dt className="text-foreground">{t("fee", { rate })}</dt>
                    <dd className="text-right">
                      <span
                        className={cn(
                          "block whitespace-nowrap font-mono font-bold",
                          calc.model === "creator" ? "text-destructive" : "text-foreground"
                        )}
                      >
                        {calc.model === "creator" ? "-" : "+"}
                        {rp(b.fee)}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{t(`feeBy.${calc.model}`)}</span>
                    </dd>
                  </div>
                </dl>

                <div
                  className={cn(
                    "mt-4 rounded-xl border p-4 sm:p-5",
                    b.net < 0 ? "border-destructive/30 bg-destructive/5" : "border-success/25 bg-success/8"
                  )}
                >
                  <p className={cn("text-sm font-bold", b.net < 0 ? "text-destructive" : "text-success")}>{t("net")}</p>
                  <p className={cn("mt-1 break-all font-mono text-2xl font-extrabold sm:text-3xl", b.net < 0 ? "text-destructive" : "text-success")}>
                    {b.net < 0 ? "-" : ""}
                    {rp(b.net)}
                  </p>
                  <p className={cn("mt-1 text-xs leading-5", b.net < 0 ? "text-destructive/90" : "text-success/90")}>{t(`netNote.${calc.model}`)}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ringkasan (dari hasil perhitungan terakhir) */}
        <dl className={cn("mt-6 grid gap-3 transition-opacity sm:grid-cols-3", stale && "opacity-50")}>
          {[
            { icon: Layers, label: t("sumCategories"), value: calc ? calc.categories.toLocaleString("id-ID") : "—" },
            { icon: Ticket, label: t("sumTickets"), value: calc ? calc.tickets.toLocaleString("id-ID") : "—" },
            { icon: Receipt, label: t("sumFee", { rate }), value: b ? rp(b.fee) : "—" },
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
      </div>
    </section>
  );
}
