"use client";

import type { ReactNode, Ref } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { useSalesText } from "@/hooks/use-sales-text";
import type { SectionInfo, SectionStatus } from "@/lib/venue/sections";

// Panel DOM di atas/di samping canvas 3D. Warna kategori = token CSS (var(--token)), tidak ada hex.

export const tokenVar = (token: string | null) => (token ? `var(--${token})` : "var(--muted-foreground)");

const STATUS_DOT: Record<SectionStatus, string> = {
  available: "bg-success",
  low: "bg-warning",
  soldout: "bg-muted-foreground",
  offsale: "bg-white/30",
  unmapped: "bg-white/15",
};

export function StatusBadge({ status }: { status: SectionStatus }) {
  const t = useTranslations("Venue.status");
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-white/90">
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
      className={cn("flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-stage/80 px-3 py-2 text-[11px] text-white/80 backdrop-blur", className)}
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
  if (!c) return <p className="text-sm text-white/70">{t("unmappedHint")}</p>;
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-2 font-bold">
        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: tokenVar(info.token) }} />
        {c.name}
      </p>
      {c.benefits && <p className="text-xs text-white/70">{c.benefits}</p>}
      <p className="text-lg font-bold">{formatIDR(Number(c.price))}</p>
      {info.status === "available" || info.status === "low" ? (
        <p className={cn("text-xs", info.status === "low" ? "text-warning" : "text-white/70")}>{t("remaining", { count: c.remaining })}</p>
      ) : info.status === "offsale" && c.sales_status !== "open" && c.sales_status !== "sold_out" ? (
        <p className="text-xs text-white/70">{sales.notOpen(c.sales_status, c.sales_start_at)}</p>
      ) : null}
    </div>
  );
}

export function SectionTooltip({ ref, info, area }: { ref: Ref<HTMLDivElement>; info?: SectionInfo; area?: string }) {
  return (
    <div
      ref={ref}
      role="tooltip"
      aria-hidden={!info}
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-10 w-56 rounded-xl border border-white/10 bg-stage/95 p-3 text-white shadow-xl transition-opacity",
        info ? "opacity-100" : "opacity-0"
      )}
    >
      {info && (
        <>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-bold">
              {info.key}
              {area && <span className="ml-1.5 font-normal text-white/60">{area}</span>}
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
      className="max-h-[48dvh] shrink-0 overflow-y-auto border-t border-white/10 bg-stage p-4 lg:max-h-none lg:w-[360px] lg:border-l lg:border-t-0 lg:p-5"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-white/60">{area}</p>
          <h2 className="text-xl font-bold">{t("sectionName", { key: info.key })}</h2>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={info.status} />
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeDetail")}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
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
