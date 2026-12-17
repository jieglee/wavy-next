"use client";

import type { ReactNode, Ref } from "react";
import { useTranslations } from "next-intl";
import { Minus, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { useSalesText } from "@/hooks/use-sales-text";
import {
  categoryStatus,
  type SectionInfo,
  type SectionStatus,
} from "@/lib/venue/sections";
import type { VenueCategory } from "@/lib/venue/api";
import type { VenueToken } from "@/lib/venue/colors";
import type { SectionPaint } from "./venue-map-2d";

// Panel DOM di atas/di samping canvas 3D. Warna kategori = token CSS (var(--token)), tidak ada hex.

export const tokenVar = (token: string | null) =>
  token ? `var(--${token})` : "var(--muted-foreground)";

/** Warna section di peta 2D, selaras dengan aturan warna stadion 3D. */
export function sectionPaint(info: SectionInfo | undefined): SectionPaint {
  if (!info || info.status === "unmapped")
    return { fill: "var(--muted-foreground)", opacity: 0.15 };
  if (info.status === "soldout")
    return { fill: "var(--muted-foreground)", opacity: 0.6 };
  if (info.status === "offsale")
    return { fill: tokenVar(info.token), opacity: 0.25 };
  return { fill: tokenVar(info.token), opacity: 0.9 };
}

const STATUS_DOT: Record<SectionStatus, string> = {
  available: "bg-success",
  low: "bg-warning",
  soldout: "bg-muted-foreground",
  offsale: "bg-muted-foreground/40",
  unmapped: "bg-muted-foreground/25",
};

export function StatusBadge({ status }: { status: SectionStatus }) {
  const t = useTranslations("Venue.status");
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground/90">
      <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[status])} />
      {t(status)}
    </span>
  );
}

export function StatusLegend({ className }: { className?: string }) {
  const t = useTranslations("Venue.status");
  return (
    <ul
      aria-label={t("legend")}
      className={cn(
        "flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-background shadow-sm px-3 py-2 text-[11px] text-foreground/80 backdrop-blur",
        className,
      )}
    >
      {(["available", "low", "soldout", "offsale"] as const).map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", STATUS_DOT[s])} />
          {t(s)}
        </li>
      ))}
    </ul>
  );
}

/** Ringkasan isi section: nama kategori, keterangan, harga, sisa kuota. */
function CategoryFacts({ info }: { info: SectionInfo }) {
  const t = useTranslations("Venue");
  const sales = useSalesText();
  const c = info.category;
  if (!c) return <p className="text-sm text-foreground/70">{t("unmappedHint")}</p>;
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-2 font-bold">
        <span
          className="h-3 w-3 shrink-0 rounded-sm"
          style={{ background: tokenVar(info.token) }}
        />
        {c.name}
      </p>
      {c.benefits && <p className="text-xs text-foreground/70">{c.benefits}</p>}
      <p className="text-lg font-bold">{formatIDR(Number(c.price))}</p>
      {info.status === "available" || info.status === "low" ? (
        <p
          className={cn(
            "text-xs",
            info.status === "low" ? "text-warning" : "text-foreground/70",
          )}
        >
          {t("remaining", { count: c.remaining })}
        </p>
      ) : info.status === "offsale" &&
        c.sales_status !== "open" &&
        c.sales_status !== "sold_out" ? (
        <p className="text-xs text-foreground/70">
          {sales.notOpen(c.sales_status, c.sales_start_at)}
        </p>
      ) : null}
    </div>
  );
}

export function SectionTooltip({
  ref,
  info,
  area,
}: {
  ref: Ref<HTMLDivElement>;
  info?: SectionInfo;
  area?: string;
}) {
  return (
    <div
      ref={ref}
      role="tooltip"
      aria-hidden={!info}
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-10 w-56 rounded-xl border border-border bg-background shadow-sm p-3 text-foreground shadow-xl transition-opacity",
        info ? "opacity-100" : "opacity-0",
      )}
    >
      {info && (
        <>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-bold">
              {info.key}
              {area && (
                <span className="ml-1.5 font-normal text-foreground/60">{area}</span>
              )}
            </span>
            <StatusBadge status={info.status} />
          </div>
          <CategoryFacts info={info} />
        </>
      )}
    </div>
  );
}

export function SectionDetail({
  info,
  area,
  onClose,
  children,
}: {
  info?: SectionInfo;
  area?: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("Venue");
  if (!info) return null;
  return (
    <aside
      aria-label={t("detailTitle", { key: info.key })}
      className="max-h-[42dvh] shrink-0 overflow-y-auto border-t border-border bg-background p-4 lg:max-h-none lg:w-[360px] lg:border-l lg:border-t-0 lg:p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-foreground/60">{area}</p>
          <h2 className="text-xl font-bold">
            {t("sectionName", { key: info.key })}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={info.status} />
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeDetail")}
            className="rounded-lg p-1.5 text-foreground/70 hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <CategoryFacts info={info} />
      {children}
    </aside>
  );
}

export function QuantityPicker({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const t = useTranslations("Venue");
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-muted disabled:opacity-40 disabled:hover:bg-transparent";
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium">{t("quantity")}</p>
        <p className="text-xs text-foreground/60">{t("quantityMax", { max })}</p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={btn}
          onClick={() => onChange(value - 1)}
          disabled={value <= 1}
          aria-label={t("decrease")}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span
          aria-live="polite"
          className="w-6 text-center text-base font-bold"
        >
          {value}
        </span>
        <button
          type="button"
          className={btn}
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={t("increase")}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function CategoryList({
  items,
  info,
  onPick,
}: {
  items: { category: VenueCategory; token: VenueToken; sections: string[] }[];
  info: Map<string, SectionInfo>;
  onPick: (sections: string[]) => void;
}) {
  const t = useTranslations("Venue");
  return (
    <aside
      aria-label={t("categories")}
      className="max-h-[36dvh] shrink-0 overflow-y-auto border-t border-border bg-background p-4 lg:max-h-none lg:w-[360px] lg:border-l lg:border-t-0 lg:p-5"
    >
      <h2 className="text-base font-bold">{t("categories")}</h2>
      <p className="mb-3 text-xs text-foreground/60">{t("categoriesHint")}</p>
      {items.length === 0 ? (
        <p className="text-sm text-foreground/70">{t("noMappedCategory")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map(({ category: c, token, sections }) => {
            const status = categoryStatus(c);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onPick(sections)}
                  className="flex w-full items-center gap-3 rounded-xl border border-border p-3 text-left hover:bg-muted/60"
                >
                  <span
                    className="h-8 w-1.5 shrink-0 rounded-full"
                    style={{ background: tokenVar(token) }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">
                      {c.name}
                    </span>
                    <span className="block truncate text-xs text-foreground/60">
                      {t("sectionCount", { count: sections.length })} ·{" "}
                      {sections.slice(0, 4).join(", ")}
                      {sections.length > 4 ? "…" : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold">
                      {formatIDR(Number(c.price))}
                    </span>
                    <StatusBadge
                      status={info.get(sections[0])?.status ?? status}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/** Legenda harga per kategori (warna + harga), ringkas; dipakai di panel kanan saat section terbuka. */
export function PriceLegend({
  items,
  className,
}: {
  items: { category: VenueCategory; token: VenueToken }[];
  className?: string;
}) {
  const t = useTranslations("Venue");
  if (!items.length) return null;
  return (
    <section aria-label={t("priceLegend")} className={cn("rounded-xl border border-border p-3", className)}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground/60">{t("priceLegend")}</h3>
      <ul className="space-y-1.5">
        {items.map(({ category: c, token }) => (
          <li key={c.id} className="flex items-center gap-2 text-xs">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tokenVar(token) }} />
            <span className="min-w-0 flex-1 truncate text-foreground/85">{c.name}</span>
            <span className="shrink-0 font-semibold">{formatIDR(Number(c.price))}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Saklar "Mode konser" (lightstick, LED, lampu sorot). */
export function ConcertToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const t = useTranslations("Venue");
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="inline-flex items-center gap-2 rounded-lg bg-background shadow-sm px-3 py-2 text-xs font-medium text-foreground backdrop-blur hover:bg-background"
    >
      <span
        aria-hidden
        className={cn("relative inline-block h-4 w-7 shrink-0 rounded-full transition-colors", on ? "bg-primary" : "bg-input")}
      >
        <span
          className={cn(
            "absolute left-0 top-0.5 h-3 w-3 rounded-full bg-white transition-transform",
            on ? "translate-x-3.5" : "translate-x-0.5",
          )}
        />
      </span>
      {t("concertMode")}
    </button>
  );
}
