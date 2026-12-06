"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CalendarPlus, Receipt } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { bsGet } from "@/lib/backstage-session";
import { formatWib, type SalesDashboard, type SalesPoint } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { EmptyState, ErrorState } from "@/components/states/async-states";
import { AdminPageHeader, btn } from "@/components/admin/admin-ui";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ChartState, DailyChart, Kpi, Panel, QuotaRing, compactIDR } from "@/components/backstage/dashboard-parts";
import { OrganizerFilter, organizerQuery, useOrganizerFilter } from "@/components/backstage/organizer-filter";
import { RefundsPanel } from "@/components/backstage/refunds-panel";

const RANGES = [7, 30, 90] as const;

/**
 * Dashboard Backstage (DESIGN §4 Modular bento). EO: event miliknya; admin: semua EO atau satu EO (filter).
 * Perlu refund (12, hanya bila ada) → KPI (6) → penjualan per hari (8) + kuota terisi (4) → order terbaru (12).
 */
export default function BackstageDashboardPage() {
  const t = useTranslations("Backstage.dashboard");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const { organizerId } = useOrganizerFilter();
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const q = organizerQuery(organizerId);
  const sales = useApiResource(ready ? `bs-dashboard${q}` : null, () => bsGet<SalesDashboard>(`/backstage/dashboard${q}`));
  const series = useApiResource(ready ? `bs-series-${days}${q}` : null, () =>
    bsGet<SalesPoint[]>(`/backstage/dashboard/sales?days=${days}${organizerQuery(organizerId, "&")}`)
  );
  useBackstageUnauthorized(sales.error, series.error);

  const newEvent = (
    <Link href="/backstage/events/new" className={btn.primary}>
      <CalendarPlus className="h-4 w-4" />
      {t("newEvent")}
    </Link>
  );

  return (
    <>
      <AdminPageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <>
            <OrganizerFilter />
            {newEvent}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        {sales.data?.refunds_required && (
          <RefundsPanel className="md:col-span-12" items={sales.data.refunds_required} onChanged={sales.reload} />
        )}
        {sales.loading ? (
          <div className="grid grid-cols-2 gap-4 md:col-span-12 lg:grid-cols-3" role="status" aria-busy>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : sales.error !== undefined || !sales.data ? (
          <ErrorState className="md:col-span-12" error={sales.error} onRetry={sales.reload} />
        ) : (
          (() => {
            const k = sales.data.kpi;
            const revenue = Number(sales.data.revenue);
            return (
              <div className="grid grid-cols-2 gap-4 md:col-span-12 lg:grid-cols-3">
                <Kpi
                  label={t("revenue")}
                  value={revenue >= 10_000_000 ? compactIDR(revenue, locale) : formatIDR(revenue)}
                  title={formatIDR(revenue)}
                  now={k?.revenue_7d}
                  prev={k?.revenue_prev_7d}
                />
                <Kpi label={t("ticketsSold")} value={String(sales.data.ticket_sold)} now={k?.sold_7d} prev={k?.sold_prev_7d} />
                <Kpi
                  label={t("pending")}
                  value={String(k?.pending_reserved ?? 0)}
                  note={t("pendingNote")}
                  tone={(k?.pending_reserved ?? 0) > 0 ? "warning" : undefined}
                />
                <Kpi label={t("checkedIn")} value={String(k?.checked_in ?? 0)} note={t("checkedInNote", { n: k?.tickets_issued ?? 0 })} />
                <Kpi
                  label={t("events")}
                  value={String(k?.events_published ?? 0)}
                  note={t("eventsNote", { total: k?.events_total ?? 0, draft: k?.events_draft ?? 0 })}
                />
                <Kpi label={t("remaining")} value={String(sales.data.remaining_ticket)} note={t("remainingNote")} />
              </div>
            );
          })()
        )}

        <Panel
          className="md:col-span-8"
          title={t("dailyTitle")}
          caption={t("dailyCaption", { days })}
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
                    days === r ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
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
            empty={<EmptyState title={t("dailyEmpty")} description={t("dailyEmptyText")} />}
          >
            {(d) => <DailyChart data={d} />}
          </ChartState>
        </Panel>

        <Panel className="md:col-span-4" title={t("quotaTitle")} caption={t("quotaCaption")}>
          <ChartState
            resource={sales}
            isEmpty={(d) => !d.per_category?.length}
            empty={<EmptyState title={t("quotaEmpty")} description={t("quotaEmptyText")} action={newEvent} />}
          >
            {(d) => <QuotaRing stats={d} />}
          </ChartState>
        </Panel>

        <Panel
          className="md:col-span-12"
          title={t("recentTitle")}
          caption={t("recentCaption")}
          action={
            <Link href="/backstage/reports" className={btn.ghost}>
              {t("recentAll")}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          <ChartState
            resource={sales}
            isEmpty={(d) => !d.recent_orders?.length}
            empty={<EmptyState className="border-0 py-6" icon={<Receipt className="h-8 w-8" />} title={t("recentEmpty")} />}
          >
            {(d) => (
              <ul className="divide-y divide-border">
                {(d.recent_orders ?? []).map((o) => (
                  <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto]">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{o.event_title}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        #{o.id} · {formatWib(o.created_at, locale)}
                      </p>
                    </div>
                    <p className="order-3 col-span-1 truncate text-sm text-muted-foreground md:order-none">
                      {o.customer_name || o.customer_email || "—"}
                    </p>
                    <OrderStatusBadge status={o.status} />
                    <p className="order-4 text-right font-mono text-sm text-foreground md:order-none">{formatIDR(Number(o.total_price))}</p>
                  </li>
                ))}
              </ul>
            )}
          </ChartState>
        </Panel>
      </div>
    </>
  );
}
