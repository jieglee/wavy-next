"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CalendarPlus, Receipt, ReceiptText, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { bsGet } from "@/lib/backstage-session";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { formatWib, type SalesDashboard } from "@/lib/backoffice";
import { ChartState, Kpi, Panel, QuotaRing, DailyChart, compactIDR } from "@/components/backstage/dashboard-parts";
import { useApiResource, type ApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { EmptyState, ErrorState } from "@/components/states/async-states";
import { AdminPageHeader, btn } from "@/components/admin/admin-ui";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip";
import { RingChart } from "@/components/charts/ring-chart";
import { Ring } from "@/components/charts/ring";
import { RingCenter } from "@/components/charts/ring-center";
import type { AdminDailyPoint, AdminRecentOrder, AdminStats, AdminTopEvent } from "@/types/type";

const RANGES = [7, 30, 90] as const;
const ORDER_STATUSES = ["paid", "pending_payment", "expired", "rejected", "refunded", "cancelled"] as const;
const ORDER_COLORS: Record<(typeof ORDER_STATUSES)[number], string> = {
  paid: "var(--chart-1)",
  pending_payment: "var(--chart-4)",
  expired: "var(--chart-5)",
  rejected: "var(--chart-2)",
  refunded: "var(--chart-3)",
  cancelled: "var(--muted-foreground)",
};

/**
 * Dashboard admin gabungan (DESIGN §4 Modular bento): ringkasan platform + penjualan (dulu dashboard EO).
 * KPI (8) → pendapatan per hari (8) + kuota terisi (4) → event terlaris (7) + order per status (5) → order terbaru (12).
 */
export default function AdminDashboardPage() {
  const t = useTranslations("Admin.dashboard");
  const tp = useTranslations("Backstage.platform");
  const ready = useBackstageSession().ready;
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const stats = useApiResource(ready ? "admin-stats" : null, () => bsGet<AdminStats>("/admin/platform/stats"));
  const sales = useApiResource(ready ? "admin-sales-dashboard" : null, () => bsGet<SalesDashboard>("/backstage/dashboard"));
  const daily = useApiResource(ready ? `admin-daily-${days}` : null, () => bsGet<AdminDailyPoint[]>(`/admin/stats/daily?days=${days}`));
  const top = useApiResource(ready ? "admin-top-events" : null, () => bsGet<AdminTopEvent[]>("/admin/stats/top-events?limit=5"));
  const recent = useApiResource(ready ? "admin-recent-orders" : null, () => bsGet<AdminRecentOrder[]>("/admin/orders/recent?limit=8"));
  useBackstageUnauthorized(stats.error, sales.error, daily.error, top.error, recent.error);

  const newEvent = (
    <Link href="/backstage/events/new" className={btn.primary}>
      <CalendarPlus className="h-4 w-4" />
      {t("newEvent")}
    </Link>
  );
  const actions = (
    <>
      <Link href="/backstage/organizers" className={btn.outline}>
        <ShieldCheck className="h-4 w-4" />
        {tp("verifyOrganizers")}
      </Link>
      <Link href="/backstage/reports" className={btn.outline}>
        <ReceiptText className="h-4 w-4" />
        {t("verifyPayments")}
      </Link>
      {newEvent}
    </>
  );

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} actions={actions} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <KpiGrid stats={stats} sales={sales} />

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
            resource={daily}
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

        <Panel className="md:col-span-7" title={t("topTitle")} caption={t("topCaption")}>
          <ChartState
            resource={top}
            isEmpty={(d) => d.length === 0}
            empty={<EmptyState title={t("topEmpty")} description={t("topEmptyText")} />}
          >
            {(d) => <TopEvents events={d} />}
          </ChartState>
        </Panel>

        <Panel className="md:col-span-5" title={t("ordersTitle")} caption={t("ordersCaption")}>
          <ChartState resource={stats} isEmpty={(d) => d.order_count === 0} empty={<EmptyState title={t("ordersEmpty")} />}>
            {(d) => <OrderStatusRing stats={d} />}
          </ChartState>
        </Panel>

        <RecentOrders className="md:col-span-12" orders={recent} />
      </div>
    </>
  );
}

/** KPI butuh dua sumber: /admin/stats (platform) dan /admin/dashboard (penjualan). Gagal salah satu = error, tanpa angka setengah. */
function KpiGrid({ stats, sales }: { stats: ApiResource<AdminStats>; sales: ApiResource<SalesDashboard> }) {
  const t = useTranslations("Admin.dashboard");
  const tp = useTranslations("Backstage.platform");
  const locale = useLocale();
  if (stats.loading || sales.loading)
    return (
      <div className="grid grid-cols-2 gap-4 md:col-span-12 lg:grid-cols-3 xl:grid-cols-5" role="status" aria-busy>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  if (stats.error !== undefined || sales.error !== undefined || !stats.data || !sales.data) {
    const retry = () => {
      if (stats.error !== undefined || !stats.data) stats.reload();
      if (sales.error !== undefined || !sales.data) sales.reload();
    };
    return <ErrorState className="md:col-span-12" error={stats.error ?? sales.error} onRetry={retry} />;
  }
  const d = stats.data;
  const s = sales.data;
  const k = s.kpi;
  const revenue = Number(d.revenue);
  return (
    <div className="grid grid-cols-2 gap-4 md:col-span-12 lg:grid-cols-3 xl:grid-cols-5">
      <Kpi
        label={t("revenue")}
        value={revenue >= 10_000_000 ? compactIDR(revenue, locale) : formatIDR(revenue)}
        title={formatIDR(revenue)}
        now={k?.revenue_7d}
        prev={k?.revenue_prev_7d}
      />
      <Kpi label={t("ticketsSold")} value={String(d.ticket_sold)} now={k?.sold_7d} prev={k?.sold_prev_7d} />
      <Kpi
        label={t("pending")}
        value={String(k?.pending_reserved ?? 0)}
        note={t("pendingNote")}
        tone={(k?.pending_reserved ?? 0) > 0 ? "warning" : undefined}
      />
      <Kpi label={t("checkedIn")} value={String(k?.checked_in ?? 0)} note={t("checkedInNote", { sold: d.ticket_sold })} />
      <Kpi label={t("orders")} value={String(d.order_count)} note={t("ordersNote", { n: d.paid_order_count })} />
      <Kpi label={t("publishedEvents")} value={String(d.published_event_count)} note={t("publishedNote", { n: d.event_count })} />
      <Kpi label={t("remaining")} value={String(s.remaining_ticket)} note={t("remainingNote")} />
      <Kpi label={t("customers")} value={String(d.customer_count)} note={t("customersNote")} />
      <Kpi
        label={tp("organizers")}
        value={String(d.organizers_by_status?.active ?? 0)}
        note={tp("organizersNote", { pending: d.organizers_awaiting_review ?? 0 })}
        tone={(d.organizers_awaiting_review ?? 0) > 0 ? "warning" : undefined}
      />
      <Kpi label={tp("staff")} value={String(d.active_staff_count ?? 0)} note={tp("staffNote")} />
    </div>
  );
}

function OrderStatusRing({ stats }: { stats: AdminStats }) {
  const t = useTranslations("Admin.dashboard");
  const ts = useTranslations("OrderStatus");
  const total = stats.order_count;
  const rows = ORDER_STATUSES.map((s) => ({ status: s, n: stats.orders_by_status?.[s] ?? 0 })).filter((r) => r.n > 0);
  const data = rows.map((r) => ({ label: ts(r.status), value: r.n, maxValue: Math.max(total, 1), color: ORDER_COLORS[r.status] }));
  return (
    <div className="flex flex-col items-center gap-4">
      <RingChart data={data} size={220}>
        {data.map((item, index) => (
          <Ring key={item.label} index={index} />
        ))}
        <RingCenter defaultLabel={t("ordersCenter", { n: total })} />
      </RingChart>
      <ul className="w-full space-y-1.5">
        {rows.map((r) => (
          <li key={r.status} className="flex items-center gap-2 text-xs">
            <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ORDER_COLORS[r.status] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate text-foreground">{ts(r.status)}</span>
            <span className="font-mono text-muted-foreground">
              {r.n}/{total}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TopEvents({ events }: { events: AdminTopEvent[] }) {
  const t = useTranslations("Admin.dashboard");
  // sumbu memakai peringkat (#1..#5); judul lengkap + artis ada di daftar di bawah chart
  const rows = events.map((e, i) => ({ rank: `#${i + 1}`, tickets: e.tickets_sold }));
  return (
    <div className="space-y-4">
      <BarChart data={rows} xDataKey="rank" aspectRatio="2 / 1">
        <Grid horizontal />
        <Bar dataKey="tickets" fill="var(--chart-line-primary)" lineCap="round" />
        <BarXAxis />
        <ChartTooltip />
      </BarChart>
      <ol className="divide-y divide-border text-sm">
        {events.map((e, i) => (
          <li key={e.id}>
            <Link href={`/backstage/events/${e.id}`} className="flex items-center gap-3 py-2 hover:text-primary">
              <span className="w-6 shrink-0 font-mono text-xs text-muted-foreground">#{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-foreground">{e.title}</span>
                {e.artist_name && <span className="block truncate font-mono text-[11px] text-muted-foreground">{e.artist_name}</span>}
              </span>
              <span className="shrink-0 text-right font-mono text-xs">
                <span className="block text-foreground">{t("topTickets", { n: e.tickets_sold })}</span>
                <span className="block text-muted-foreground">{formatIDR(Number(e.revenue))}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

function RecentOrders({ orders, className }: { orders: ApiResource<AdminRecentOrder[]>; className?: string }) {
  const t = useTranslations("Admin.dashboard");
  const locale = useLocale();
  const all = (
    <Link href="/backstage/reports" className={btn.ghost}>
      {t("recentAll")}
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
  return (
    <Panel className={className} title={t("recentTitle")} caption={t("recentCaption")} action={all}>
      <ChartState
        resource={orders}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState className="border-0 py-6" icon={<Receipt className="h-8 w-8" />} title={t("recentEmpty")} />}
      >
        {(rows) => (
          <>
            {/* md+: tabel */}
            <div className="-mx-4 hidden md:block sm:-mx-6">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="border-y border-border bg-surface">
                  <tr className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                    <th className="w-[38%] px-4 py-3 font-medium sm:pl-6">{t("col.event")}</th>
                    <th className="px-4 py-3 font-medium">{t("col.buyer")}</th>
                    <th className="px-4 py-3 font-medium">{t("col.status")}</th>
                    <th className="px-4 py-3 text-right font-medium sm:pr-6">{t("col.total")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((o) => (
                    <tr key={o.id} className="align-middle">
                      <td className="px-4 py-3 sm:pl-6">
                        <p className="truncate font-semibold text-foreground">{o.event_title}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          #{o.id} · {formatWib(o.created_at, locale)}
                        </p>
                      </td>
                      <td className="truncate px-4 py-3 text-foreground">{o.customer_name}</td>
                      <td className="px-4 py-3">
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-foreground sm:pr-6">
                        {formatIDR(Number(o.total_price))}
                        <span className="block text-[11px] text-muted-foreground">{t("qty", { n: o.quantity })}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* < md: card list */}
            <ul className="space-y-3 md:hidden">
              {rows.map((o) => (
                <li key={o.id} className="space-y-2 rounded-xl border border-border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-semibold text-foreground">{o.event_title}</p>
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">
                    #{o.id} · {formatWib(o.created_at, locale)}
                  </p>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="min-w-0 truncate text-foreground">{o.customer_name}</span>
                    <span className="shrink-0 font-mono text-foreground">{formatIDR(Number(o.total_price))}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </ChartState>
    </Panel>
  );
}
