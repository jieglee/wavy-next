"use client";

import { useTranslations } from "next-intl";
import { bsGet } from "@/lib/backstage-session";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { EmptyState, ErrorState } from "@/components/states/async-states";
import { ChartState, Kpi, Panel } from "@/components/backstage/dashboard-parts";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip";

export type VisitorStats = {
  tickets: number;
  checked_in: number;
  not_checked_in: number;
  owners: number;
  per_category: { category_id: number; name: string; tickets: number; checked_in: number }[];
  per_hour: { hour: string; checked_in: number }[];
};

/** Pengunjung > Statistik: tiket terbit, pemilik, sudah/belum check-in, per kategori (Bklit). */
export default function EventVisitorStatsPage() {
  const t = useTranslations("Backstage.visitors");
  const ready = useBackstageSession().ready;
  const { event } = useWorkspaceEvent();
  const stats = useApiResource(ready ? `bs-ev-visitors-${event.id}` : null, () =>
    bsGet<VisitorStats>(`/backstage/events/${event.id}/stats/visitors`)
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
          <Kpi label={t("tickets")} value={String(stats.data.tickets)} note={t("ticketsNote")} />
          <Kpi label={t("owners")} value={String(stats.data.owners)} note={t("ownersNote")} />
          <Kpi label={t("checkedIn")} value={String(stats.data.checked_in)} />
          <Kpi label={t("notCheckedIn")} value={String(stats.data.not_checked_in)} />
        </div>
      )}
      <Panel title={t("perCategoryTitle")} caption={t("perCategoryCaption")}>
        <ChartState resource={stats} isEmpty={(d) => d.tickets === 0} empty={<EmptyState title={t("empty")} description={t("emptyText")} />}>
          {(d) => (
            <div className="space-y-4">
              <BarChart data={d.per_category.map((c) => ({ name: c.name, tickets: c.tickets }))} xDataKey="name" aspectRatio="2.4 / 1">
                <Grid horizontal />
                <Bar dataKey="tickets" fill="var(--chart-line-primary)" lineCap="round" />
                <BarXAxis />
                <ChartTooltip />
              </BarChart>
              <ul className="space-y-3">
                {d.per_category.map((c) => (
                  <li key={c.category_id}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="text-foreground">{c.name}</span>
                      <span className="font-mono text-xs text-muted-foreground">{t("checkedOf", { n: c.checked_in, total: c.tickets })}</span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label={t("checkedOf", { n: c.checked_in, total: c.tickets })}
                    >
                      <div className="h-full bg-success" style={{ width: `${c.tickets ? (c.checked_in / c.tickets) * 100 : 0}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ChartState>
      </Panel>
    </section>
  );
}
