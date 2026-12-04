"use client";

import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowRight, CircleCheck, QrCode } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/api";
import { useApiResource, type ApiResource } from "@/hooks/use-api-resource";
import { useAuthToken, useAuthUser } from "@/hooks/use-auth-session";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/async-states";
import { formatIDR } from "@/lib/price";
import { useAccountNotifications } from "@/components/account/account-shell";
import FeaturedPicks from "@/components/landing/featured-picks";
import type { CustomerLevel, Order, Ticket } from "@/types/type";

// Beranda dasbor customer (DESIGN §4 Modular): ringkasan angka → tiket terdekat (8) + perlu dibayar & notifikasi (4)
// → rekomendasi konser. Semua dari API; tiap blok punya state loading / kosong / error sendiri.
export default function DashboardHomePage() {
  const t = useTranslations("Account.home");
  const tLevel = useTranslations("Profile.level");
  const authed = !!useAuthToken();
  const user = useAuthUser<{ name?: string; email?: string }>();
  const name = user?.name || user?.email?.split("@")[0];

  const tickets = useApiResource(authed ? "tickets" : null, () => apiGet<Ticket[]>("/tickets"));
  const orders = useApiResource(authed ? "orders-history" : null, () => apiGet<Order[]>("/orders/history"));
  const level = useApiResource(authed ? "me-level" : null, () => apiGet<CustomerLevel>("/me/level"));
  const notifications = useAccountNotifications();

  // tiket yang belum dipakai dan acaranya belum lewat (hari ini masih dihitung), urut dari yang paling dekat
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const upcoming = tickets.data
    ?.filter((tk) => !tk.is_scanned && new Date(tk.date).getTime() >= startOfToday)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const pending = orders.data?.filter((o) => o.status === "pending_payment");
  const levelLabel = level.data
    ? tLevel.has(`labels.l${level.data.level}`)
      ? tLevel(`labels.l${level.data.level}`)
      : level.data.level_label
    : undefined;

  return (
    <div className="space-y-8">
      <header>
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {name ? t("greeting", { name }) : t("greetingFallback")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <section aria-label={t("statsLabel")} className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile label={t("stats.activeTickets")} resource={tickets} value={() => String(upcoming?.length ?? 0)} href="/tickets" />
        <StatTile label={t("stats.pendingOrders")} resource={orders} value={() => String(pending?.length ?? 0)} href="/orders" highlight={!!pending?.length} />
        <StatTile label={t("stats.attended")} resource={level} value={(d) => String(d.attended_concerts)} href="/me" />
        <StatTile label={t("stats.level")} resource={level} value={(d) => `${d.level} · ${levelLabel}`} href="/me" />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Panel title={t("upcoming.title")} action={<PanelLink href="/tickets">{t("seeAll")}</PanelLink>} className="lg:col-span-8">
          {tickets.loading ? (
            <LoadingState rows={2} />
          ) : tickets.error !== undefined || !upcoming ? (
            <ErrorState error={tickets.error} onRetry={tickets.reload} />
          ) : upcoming.length === 0 ? (
            <EmptyState
              title={t("upcoming.emptyTitle")}
              description={t("upcoming.emptyDescription")}
              action={
                <Link href="/concerts" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110">
                  {t("explore")}
                </Link>
              }
            />
          ) : (
            <ul className="space-y-3">
              {upcoming.slice(0, 3).map((tk) => (
                <UpcomingTicket key={tk.id} ticket={tk} />
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-6 lg:col-span-4">
          <Panel title={t("pending.title")} action={<PanelLink href="/orders">{t("seeAll")}</PanelLink>}>
            {orders.loading ? (
              <LoadingState rows={1} />
            ) : orders.error !== undefined || !pending ? (
              <ErrorState error={orders.error} onRetry={orders.reload} />
            ) : pending.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <CircleCheck className="h-4 w-4 shrink-0 text-success" />
                {t("pending.empty")}
              </p>
            ) : (
              <ul className="space-y-3">
                {pending.slice(0, 3).map((o) => (
                  <PendingOrder key={o.id} order={o} />
                ))}
              </ul>
            )}
          </Panel>

          <Panel title={t("notifications.title")} action={<PanelLink href="/notifications">{t("seeAll")}</PanelLink>}>
            {notifications.loading ? (
              <LoadingState rows={2} />
            ) : notifications.error !== undefined || !notifications.data ? (
              <ErrorState error={notifications.error} onRetry={notifications.reload} />
            ) : notifications.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("notifications.empty")}</p>
            ) : (
              <ul className="space-y-3">
                {notifications.data.slice(0, 3).map((n) => (
                  <li key={n.id} className="flex gap-2">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-border" : "bg-primary"}`} aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-foreground">{n.title}</span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{n.message}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
        <FeaturedPicks viewAllHref="/concerts" />
      </section>
    </div>
  );
}

function StatTile<T>({
  label,
  resource,
  value,
  href,
  highlight = false,
}: {
  label: string;
  resource: ApiResource<T>;
  value: (data: T) => string;
  href: string;
  highlight?: boolean;
}) {
  const t = useTranslations("Account.home");
  return (
    <Link
      href={href}
      className={`group min-w-0 rounded-xl border bg-background p-4 transition-colors hover:border-primary/40 ${highlight ? "border-warning/40" : "border-border"}`}
    >
      <p className="truncate font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{label}</p>
      {resource.loading ? (
        <div className="mt-2 h-7 w-16 animate-pulse rounded bg-muted" aria-hidden />
      ) : resource.error !== undefined || resource.data === undefined ? (
        <p className="mt-1 text-xs text-destructive">{t("statError")}</p>
      ) : (
        <p className={`mt-1 truncate font-display text-2xl font-bold tracking-tight ${highlight ? "text-warning" : "text-foreground"}`}>
          {value(resource.data)}
        </p>
      )}
    </Link>
  );
}

// Versi ringkas baris pesanan untuk kolom sempit (4/12): judul + kode & total mono, tombol bayar ke detail pesanan.
function PendingOrder({ order }: { order: Order }) {
  const t = useTranslations("Account.home");
  const tOrders = useTranslations("Orders");
  return (
    <li>
      <Link
        href={`/orders/${order.id}`}
        className="block space-y-2 rounded-xl border border-warning/30 bg-warning/5 p-3 transition-colors hover:border-warning/60"
      >
        <p className="truncate text-sm font-semibold text-foreground">{order.event_title || tOrders("eventUnavailable")}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
            {tOrders("code", { id: order.id })} · {tOrders("quantity", { count: order.quantity })}
          </span>
          <span className="shrink-0 font-mono text-sm font-bold text-foreground">{formatIDR(Number(order.total_price))}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">
          {t("pending.pay")}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </Link>
    </li>
  );
}

function UpcomingTicket({ ticket }: { ticket: Ticket }) {
  const t = useTranslations("Account.home");
  const format = useFormatter();
  const date = new Date(ticket.date);
  const valid = !isNaN(date.getTime());
  return (
    <li>
      <Link
        href={`/tickets/${ticket.id}`}
        className="flex items-center gap-4 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-primary/40 sm:p-4"
      >
        <div className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-foreground py-2 text-background">
          <span className="font-mono text-[10px] uppercase tracking-widest text-background/70">
            {valid ? format.dateTime(date, { month: "short", timeZone: "Asia/Jakarta" }) : "—"}
          </span>
          <span className="font-display text-xl font-bold leading-tight">
            {valid ? format.dateTime(date, { day: "numeric", timeZone: "Asia/Jakarta" }) : "—"}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-bold text-foreground">{ticket.title}</p>
          <p className="truncate text-xs text-muted-foreground">{ticket.venue}</p>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-widest text-primary">{ticket.category}</p>
        </div>
        <span className="hidden shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-bold text-foreground sm:flex">
          <QrCode className="h-3.5 w-3.5" />
          {t("upcoming.showQr")}
        </span>
      </Link>
    </li>
  );
}

function Panel({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`space-y-4 rounded-xl border border-border bg-background p-4 sm:p-6 ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-primary hover:underline">
      {children}
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}
