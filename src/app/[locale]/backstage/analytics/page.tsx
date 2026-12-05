"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { bsGet } from "@/lib/backstage-session";
import type { SalesDashboard, SalesPoint } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { EmptyState } from "@/components/states/async-states";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { ChartState, DailyChart, Panel, compactIDR } from "@/components/backstage/dashboard-parts";
import { OrganizerFilter, organizerQuery, useOrganizerFilter } from "@/components/backstage/organizer-filter";

const RANGES = [7, 30, 90] as const;

/** Analitik: tren penjualan harian (rentang 7/30/90 hari) + kinerja per event & kategori terlaris. */
export default function BackstageAnalyticsPage() {
  const t = useTranslations("Backstage.analytics");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const { organizerId } = useOrganizerFilter();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const q = organizerQuery(organizerId);
  const sales = useApiResource(ready ? `bs-dashboard${q}#analytics` : null, () => bsGet<SalesDashboard>(`/backstage/dashboard${q}`));
  const series = useApiResource(ready ? `bs-series-${days}${q}#analytics` : null, () =>
    bsGet<SalesPoint[]>(`/backstage/dashboard/sales?days=${days}${organizerQuery(organizerId, "&")}`)
  );
  useBackstageUnauthorized(sales.error, series.error);

  const total = series.data?.reduce((s, p) => s + p.revenue, 0) ?? 0;
  const tickets = series.data?.reduce((s, p) => s + p.tickets, 0) ?? 0;

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} actions={<OrganizerFilter />} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Panel
          className="md:col-span-12"
          title={t("trendTitle")}
          caption={t("trendCaption", { days, revenue: compactIDR(total, locale), tickets })}
          action={
            <div role="group" aria-label={t("rangeLabel")} className="inline-flex rounded-lg border border-border p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={days === r}
                  onClick={() => setDays(r)}
                  className={cn(
                    "rounded-md px-2 py-1 font-mono text-[11px] transition-colors",
                    days === r ? "bg-gradient-to-r from-primary to-primary-glow text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t("rangeDays", { n: r })}
                </button>
              ))}
            </div>
          }
        >
          <ChartState
            resource={series}
            isEmpty={(d) => d.every((p) => p.revenue === 0)}
            empty={<EmptyState title={t("empty")} description={t("emptyText")} />}
          >
            {(d) => <DailyChart data={d} />}
          </ChartState>
        </Panel>

        <Panel className="md:col-span-7" title={t("byEventTitle")} caption={t("byEventCaption")}>
          <ChartState resource={sales} isEmpty={(d) => !d.per_category?.length} empty={<EmptyState title={t("empty")} description={t("emptyText")} />}>
            {(d) => {
              const events = new Map<number, { title: string; revenue: number; sold: number; quota: number }>();
              for (const c of d.per_category ?? []) {
                const e = events.get(c.event_id) ?? { title: c.event_title, revenue: 0, sold: 0, quota: 0 };
                e.revenue += Number(c.revenue);
                e.sold += c.sold;
                e.quota += c.quota;
                events.set(c.event_id, e);
              }
              const rows = [...events.values()].sort((a, b) => b.revenue - a.revenue);
              const max = Math.max(1, ...rows.map((r) => r.revenue));
              return (
                <ul className="space-y-3">
                  {rows.map((r) => (
                    <li key={r.title}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-semibold text-foreground">{r.title}</span>
                        <span className="shrink-0 font-mono text-foreground">{formatIDR(r.revenue)}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-gradient-to-r from-info to-primary-glow" style={{ width: `${(r.revenue / max) * 100}%` }} />
                      </div>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">{t("soldOf", { sold: r.sold, quota: r.quota })}</p>
                    </li>
                  ))}
                </ul>
              );
            }}
          </ChartState>
        </Panel>

        <Panel className="md:col-span-5" title={t("topTitle")} caption={t("topCaption")}>
          <ChartState resource={sales} isEmpty={(d) => !d.per_category?.some((c) => c.sold > 0)} empty={<EmptyState title={t("empty")} description={t("emptyText")} />}>
            {(d) => (
              <ol className="divide-y divide-border">
                {[...(d.per_category ?? [])]
                  .filter((c) => c.sold > 0)
                  .sort((a, b) => b.sold - a.sold)
                  .slice(0, 5)
                  .map((c, i) => (
                    <li key={c.category_id} className="flex items-center gap-3 py-2.5">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-bold text-primary">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground">{c.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{c.event_title}</span>
                      </span>
                      <span className="shrink-0 font-mono text-sm text-foreground">{t("ticketsN", { n: c.sold })}</span>
                    </li>
                  ))}
              </ol>
            )}
          </ChartState>
        </Panel>
      </div>
    </>
  );
}
