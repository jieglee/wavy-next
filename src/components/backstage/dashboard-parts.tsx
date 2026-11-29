"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import type { SalesDashboard } from "@/lib/backoffice";
import type { ApiResource } from "@/hooks/use-api-resource";
import { ErrorState } from "@/components/states/async-states";
import { AreaChart, Area } from "@/components/charts/area-chart";
import { Grid } from "@/components/charts/grid";
import { XAxis } from "@/components/charts/x-axis";
import { ChartTooltip } from "@/components/charts/tooltip";
import { RingChart } from "@/components/charts/ring-chart";
import { Ring } from "@/components/charts/ring";
import { RingCenter } from "@/components/charts/ring-center";

// Bagian dashboard Backstage yang dipakai bersama: dashboard EO/admin, Dashboard platform, statistik ruang kerja event.
// Chart hanya Bklit (DESIGN §5), warna dari --chart-*.

export const QUOTA_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
export type DailyPoint = { date: string; revenue: number; tickets: number };

export function Panel({
  title,
  caption,
  action,
  className,
  children,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold tracking-tight text-foreground">{title}</h2>
          {caption && <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{caption}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** loading (skeleton) / kosong / error (coba lagi) — DESIGN §5. */
export function ChartState<T>({
  resource,
  isEmpty,
  empty,
  children,
}: {
  resource: ApiResource<T>;
  isEmpty: (d: T) => boolean;
  empty: ReactNode;
  children: (d: T) => ReactNode;
}) {
  if (resource.loading) return <div className="aspect-2/1 w-full animate-pulse rounded-lg bg-muted" role="status" aria-busy />;
  if (resource.error !== undefined || resource.data === undefined)
    return <ErrorState error={resource.error} onRetry={resource.reload} className="border-0 py-6" />;
  if (isEmpty(resource.data)) return <>{empty}</>;
  return <>{children(resource.data)}</>;
}

// angka besar di tile KPI diringkas (Rp23,2 jt) supaya tidak terpotong; nilai penuh di title
export const compactIDR = (value: number, locale: string) =>
  `Rp${new Intl.NumberFormat(locale === "en" ? "en-US" : "id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;

export function Kpi({
  label,
  value,
  title,
  note,
  now,
  prev,
  tone,
}: {
  label: string;
  value: string;
  title?: string;
  note?: string;
  now?: number;
  prev?: number;
  tone?: "warning";
}) {
  const t = useTranslations("Admin.dashboard");
  let foot: ReactNode = note ? <span className="text-muted-foreground">{note}</span> : null;
  // tren: 7 hari terakhir vs 7 hari sebelumnya (paid_at)
  if (now !== undefined && prev !== undefined) {
    const diff = now - prev;
    const pct = prev > 0 ? Math.round((diff / prev) * 100) : null;
    const up = diff >= 0;
    foot =
      diff === 0 && prev === 0 ? (
        <span className="text-muted-foreground">{t("deltaNone")}</span>
      ) : (
        <span className={cn("inline-flex items-center gap-0.5", diff === 0 ? "text-muted-foreground" : up ? "text-success" : "text-destructive")}>
          {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
          {pct === null ? t("deltaNew") : t("delta", { pct: `${up ? "+" : ""}${pct}` })}
        </span>
      );
  }
  return (
    <div className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
      <p className="truncate font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground sm:text-[11px]">{label}</p>
      <p
        title={title}
        className={cn("mt-2 truncate font-display text-xl font-bold tracking-tight sm:text-3xl", tone === "warning" ? "text-warning" : "text-foreground")}
      >
        {value}
      </p>
      {foot && <p className="mt-1 truncate font-mono text-[11px]">{foot}</p>}
    </div>
  );
}

export function DailyChart({ data }: { data: DailyPoint[] }) {
  const t = useTranslations("Admin.dashboard");
  const total = data.reduce((s, p) => s + p.revenue, 0);
  const tickets = data.reduce((s, p) => s + p.tickets, 0);
  return (
    <div className="space-y-3">
      <p className="font-mono text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">{formatIDR(total)}</span> · {t("dailyTickets", { n: tickets })}
      </p>
      <AreaChart data={data.map((p) => ({ date: new Date(`${p.date}T00:00:00+07:00`), revenue: p.revenue }))} aspectRatio="2 / 1">
        <Grid horizontal />
        <Area dataKey="revenue" fill="var(--chart-line-primary)" />
        <XAxis />
        <ChartTooltip />
      </AreaChart>
    </div>
  );
}

/** Kuota terisi (terjual + pending aktif / kuota) — 4 kategori dengan kuota terbesar. */
export function QuotaRing({ stats }: { stats: SalesDashboard }) {
  const t = useTranslations("Admin.dashboard");
  const cats = [...(stats.per_category ?? [])].sort((a, b) => b.quota - a.quota);
  const top = cats.slice(0, QUOTA_COLORS.length);
  const quota = cats.reduce((s, c) => s + c.quota, 0);
  const filled = cats.reduce((s, c) => s + c.sold + c.pending, 0);
  const pct = quota > 0 ? Math.round((filled / quota) * 100) : 0;
  const data = top.map((c, i) => ({
    label: `${c.name} · ${c.event_title}`,
    value: c.sold + c.pending,
    maxValue: Math.max(c.quota, 1),
    color: QUOTA_COLORS[i],
  }));
  return (
    <div className="flex flex-col items-center gap-4">
      <RingChart data={data} size={220}>
        {data.map((item, index) => (
          <Ring key={item.label} index={index} />
        ))}
        <RingCenter defaultLabel={t("quotaCenter", { pct })} />
      </RingChart>
      <ul className="w-full space-y-1.5">
        {top.map((c, i) => (
          <li key={c.category_id} className="flex items-center gap-2 text-xs">
            <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: QUOTA_COLORS[i] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-foreground">
              {c.name} <span className="text-muted-foreground">· {c.event_title}</span>
            </span>
            <span className="font-mono text-muted-foreground">
              {c.sold + c.pending}/{c.quota}
            </span>
          </li>
        ))}
      </ul>
      {cats.length > top.length && (
        <p className="w-full font-mono text-[11px] text-muted-foreground">{t("quotaMore", { n: cats.length - top.length })}</p>
      )}
    </div>
  );
}

