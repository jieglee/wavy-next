"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { bsGet } from "@/lib/backstage-session";
import type { SalesDashboard, SalesPoint } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { EmptyState, ErrorState } from "@/components/states/async-states";
import { ChartState, DailyChart, Kpi, Panel, compactIDR } from "@/components/backstage/dashboard-parts";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip";

const RANGES = [7, 30, 90] as const;

/** Penjualan > Statistik: KPI event, penjualan per hari, tiket & pendapatan per kategori (Bklit). */
export default function EventSalesStatsPage() {
  const t = useTranslations("Backstage.sales");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const { event } = useWorkspaceEvent();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const stats = useApiResource(ready ? `bs-ev-dash-${event.id}` : null, () =>
    bsGet<SalesDashboard>(`/backstage/dashboard?event_id=${event.id}`)
  );
  const series = useApiResource(ready ? `bs-ev-series-${event.id}-${days}` : null, () =>
    bsGet<SalesPoint[]>(`/backstage/dashboard/sales?event_id=${event.id}&days=${days}`)
  );

  return (
    <section className="space-y-4">
      <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("statsTitle")}</h2>
      {stats.loading ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" role="status" aria-busy>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : stats.error !== undefined || !stats.data ? (
        <ErrorState error={stats.error} onRetry={stats.reload} />
      ) : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Kpi
            label={t("revenue")}
            value={stats.data.revenue >= 1_000_000 ? compactIDR(stats.data.revenue, locale) : formatIDR(stats.data.revenue)}
            title={formatIDR(stats.data.revenue)}
            now={stats.data.kpi?.revenue_7d}
            prev={stats.data.kpi?.revenue_prev_7d}
          />
          <Kpi label={t("sold")} value={String(stats.data.ticket_sold)} now={stats.data.kpi?.sold_7d} prev={stats.data.kpi?.sold_prev_7d} />
          <Kpi
            label={t("pending")}
            value={String(stats.data.kpi?.pending_reserved ?? 0)}
            tone={(stats.data.kpi?.pending_reserved ?? 0) > 0 ? "warning" : undefined}
            note={t("pendingNote")}
          />
          <Kpi label={t("remaining")} value={String(stats.data.remaining_ticket)} note={t("remainingNote")} />
        </div>
      )}

      <Panel
        title={t("dailyTitle")}
        caption={t("dailyCaption", { days })}
        action={
          <div role="group" aria-label={t("range")} className="inline-flex rounded-lg border border-border p-0.5">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={days === r}
                onClick={() => setDays(r)}
                className={cn(
                  "rounded-md px-2 py-1 font-mono text-[11px] transition-colors",
                  days === r ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t("rangeDays", { n: r })}
              </button>
            ))}
          </div>
        }
      >
        <ChartState resource={series} isEmpty={(d) => d.every((p) => p.revenue === 0)} empty={<EmptyState title={t("dailyEmpty")} />}>
          {(d) => <DailyChart data={d} />}
        </ChartState>
      </Panel>

      <Panel title={t("perCategoryTitle")} caption={t("perCategoryCaption")}>
        <ChartState resource={stats} isEmpty={(d) => !d.per_category?.length} empty={<EmptyState title={t("perCategoryEmpty")} />}>
          {(d) => {
            const rows = d.per_category ?? [];
            return (
              <div className="space-y-4">
                <BarChart data={rows.map((c) => ({ name: c.name, sold: c.sold }))} xDataKey="name" aspectRatio="2.4 / 1">
                  <Grid horizontal />
                  <Bar dataKey="sold" fill="var(--chart-line-primary)" lineCap="round" />
                  <BarXAxis />
                  <ChartTooltip />
                </BarChart>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead className="border-b border-border font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-3 font-medium">{t("col.category")}</th>
                        <th className="py-2 pr-3 text-right font-medium">{t("col.sold")}</th>
                        <th className="py-2 pr-3 text-right font-medium">{t("col.pending")}</th>
                        <th className="py-2 pr-3 text-right font-medium">{t("col.remaining")}</th>
                        <th className="py-2 text-right font-medium">{t("col.revenue")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {rows.map((c) => (
                        <tr key={c.category_id}>
                          <td className="py-2 pr-3 text-foreground">{c.name}</td>
                          <td className="py-2 pr-3 text-right font-mono">
                            {c.sold}/{c.quota}
                          </td>
                          <td className="py-2 pr-3 text-right font-mono">{c.pending}</td>
                          <td className="py-2 pr-3 text-right font-mono">{c.remaining}</td>
                          <td className="py-2 text-right font-mono">{formatIDR(c.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }}
        </ChartState>
      </Panel>
    </section>
  );
}
