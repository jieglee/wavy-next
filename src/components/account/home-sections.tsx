"use client";

import { Armchair, ArrowRight, CalendarDays, Clock3, Compass, Heart, MapPin, QrCode, Receipt, Ticket as TicketIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { seatLabelArgs } from "@/lib/venue/seat-label";
import { EventArtwork, EventPoster } from "@/components/concerts/event-poster";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ErrorState } from "@/components/states/async-states";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import type { ApiResource } from "@/hooks/use-api-resource";
import type { Concert, Order, Ticket } from "@/types/type";
import { isUpcoming, useAccountData } from "./account-data";
import { CardTitle, GlassCard, staggerChild } from "./account-ui";

const JKT = "Asia/Jakarta";
const DAY = 86_400_000;

/** yyyy-mm-dd di Asia/Jakarta, untuk menghitung selisih hari kalender. */
const jktDay = (d: number) => new Date(d + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const daysUntil = (date: string, now: number) =>
  Math.round((Date.parse(jktDay(new Date(date).getTime())) - Date.parse(jktDay(now))) / DAY);

const pill = "inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium transition-colors";
export const pillDark = cn(pill, "bg-foreground text-background hover:bg-foreground/85");
export const pillGhost = cn(pill, "border border-border bg-card/60 text-foreground hover:bg-card");

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-foreground/[0.06] motion-reduce:animate-none", className)} />;
}

function SectionError({ resource }: { resource: Pick<ApiResource<unknown>, "error" | "reload"> }) {
  return <ErrorState error={resource.error} onRetry={resource.reload} className="border-0 bg-transparent py-6" />;
}

// ---------------------------------------------------------------- konser terdekat

export function NextConcertCard({ now }: { now: number }) {
  const t = useTranslations("Account.home.next");
  const tv = useTranslations("Venue.seat");
  const format = useFormatter();
  const { tickets, nextTicket, nextTicketCount } = useAccountData();

  if (tickets.loading || now === 0) {
    return (
      <GlassCard className="flex gap-4 p-4 sm:gap-5 sm:p-5">
        <Skeleton className="aspect-[4/5] w-[88px] shrink-0 rounded-xl sm:w-[148px]" />
        <div className="flex-1 space-y-3 py-1">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </GlassCard>
    );
  }
  if (tickets.error !== undefined) {
    return (
      <GlassCard>
        <SectionError resource={tickets} />
      </GlassCard>
    );
  }
  if (!nextTicket) {
    return (
      <GlassCard className="flex flex-col items-start justify-center gap-3 p-6 sm:p-8">
        <span className="flex size-11 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground">
          <TicketIcon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight text-foreground">{t("emptyTitle")}</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">{t("emptyDescription")}</p>
        </div>
        <Link href="/concerts" className={pillDark}>
          <Compass className="h-4 w-4" />
          {t("browse")}
        </Link>
      </GlassCard>
    );
  }

  const tk = nextTicket;
  const days = daysUntil(tk.date, now);
  const when = days <= 0 ? t("today") : days === 1 ? t("tomorrow") : t("inDays", { count: days });
  const seat = seatLabelArgs(tk);

  return (
    // Kartu brand Wavy: pink penuh + lingkaran flat (putih & biru royal) seperti art login; satu-satunya kartu berwarna.
    <motion.article
      variants={staggerChild}
      aria-labelledby="next-concert-title"
      className="relative isolate flex gap-4 overflow-hidden rounded-[18px] bg-primary p-4 text-primary-foreground shadow-lg shadow-primary/25 sm:gap-5 sm:p-5"
    >
      <span aria-hidden className="absolute -right-16 -top-20 -z-10 size-64 rounded-full border-[28px] border-primary-foreground/15" />
      <span aria-hidden className="absolute -bottom-24 -right-10 -z-10 size-56 rounded-full bg-brand-indigo/85" />
      <div className="relative aspect-[4/5] w-[88px] shrink-0 overflow-hidden rounded-xl shadow-lg shadow-brand-indigo-deep/30 ring-2 ring-primary-foreground/30 sm:w-[148px]">
        <EventArtwork poster={tk.poster_url} title={tk.title} ratio={4 / 5} size="md" loading="eager" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary-foreground/80">{t("eyebrow")}</span>
          <span className="rounded-full bg-primary-foreground px-2 py-0.5 text-[11px] font-semibold text-primary">{when}</span>
        </div>
        <h2 id="next-concert-title" className="mt-1.5 line-clamp-2 text-[17px] font-bold leading-snug tracking-tight sm:text-[20px]">
          {tk.title}
        </h2>
        <ul className="mt-2.5 space-y-1.5 text-[13px] text-primary-foreground/85">
          <li className="flex items-center gap-2">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {format.dateTime(new Date(tk.date), { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: JKT })}
              {" · "}
              {format.dateTime(new Date(tk.date), { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: JKT })}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{tk.venue}</span>
          </li>
          <li className="flex items-center gap-2">
            {seat ? <Armchair className="h-3.5 w-3.5 shrink-0" /> : <TicketIcon className="h-3.5 w-3.5 shrink-0" />}
            <span className="truncate">
              {seat ? tv("label", seat) : tk.category}
              {nextTicketCount > 1 && ` · ${t("ticketCount", { count: nextTicketCount })}`}
            </span>
          </li>
        </ul>
        <div className="mt-auto flex flex-wrap gap-2 pt-4">
          <Link href={`/tickets/${tk.id}`} className={cn(pill, "bg-primary-foreground font-semibold text-primary hover:bg-primary-foreground/90")}>
            <QrCode className="h-4 w-4" />
            {t("showQr")}
          </Link>
          <Link
            href={`/concerts/${tk.event_id}`}
            className={cn(pill, "hidden border border-primary-foreground/50 text-primary-foreground hover:bg-primary-foreground/10 sm:inline-flex")}
          >
            {t("details")}
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

// ---------------------------------------------------------------- statistik

type Stat = { key: string; value: number; hint: string; progress?: number; tone: string };

export function StatGrid({ now }: { now: number }) {
  const t = useTranslations("Account.home.stats");
  const { tickets, orders, favorites, pendingCount } = useAccountData();
  const loading = tickets.loading || orders.loading || favorites.loading || now === 0;
  const failed = [tickets, orders, favorites].find((r) => r.error !== undefined);

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <GlassCard key={i} as="div" className="space-y-3 p-4">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-1 w-full" />
          </GlassCard>
        ))}
      </div>
    );
  }
  if (failed) {
    return (
      <GlassCard>
        <SectionError resource={failed} />
      </GlassCard>
    );
  }

  const list = tickets.data ?? [];
  const all = orders.data ?? [];
  const active = list.filter((tk) => !tk.is_scanned && isUpcoming(tk.date, now)).length;
  const paid = all.filter((o) => o.status === "paid").length;
  const artists = favorites.data?.artists.length ?? 0;
  const ratio = (a: number, b: number) => (b > 0 ? a / b : 0);

  const stats: Stat[] = [
    { key: "activeTickets", value: active, hint: t("activeTicketsHint", { total: list.length }), progress: ratio(active, list.length), tone: "bg-primary" },
    { key: "pending", value: pendingCount, hint: pendingCount ? t("pendingHint") : t("pendingNone"), progress: ratio(pendingCount, all.length), tone: "bg-warning" },
    { key: "artists", value: artists, hint: t("artistsHint"), tone: "bg-info" },
    { key: "orders", value: all.length, hint: t("ordersHint", { paid }), progress: ratio(paid, all.length), tone: "bg-info" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      {stats.map((s) => (
        <GlassCard key={s.key} as="div" className="flex flex-col p-4">
          <p className="text-[12px] font-medium text-muted-foreground">{t(s.key)}</p>
          <p className="mt-1.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-foreground">{s.value}</p>
          <p className="mt-1.5 line-clamp-1 text-[11.5px] text-muted-foreground">{s.hint}</p>
          <div className="mt-auto pt-3">
            <div
              className="h-1 overflow-hidden rounded-full bg-foreground/[0.07]"
              role={s.progress === undefined ? undefined : "progressbar"}
              aria-label={s.progress === undefined ? undefined : t(s.key)}
              aria-valuenow={s.progress === undefined ? undefined : Math.round(s.progress * 100)}
              aria-valuemin={s.progress === undefined ? undefined : 0}
              aria-valuemax={s.progress === undefined ? undefined : 100}
            >
              {s.progress !== undefined && (
                <motion.div
                  className={cn("h-full rounded-full", s.tone)}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.round(s.progress * 100)}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                />
              )}
            </div>
          </div>
        </GlassCard>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- status pesanan (Bklit stacked bar)

// warna chart hanya --chart-1..5 (DESIGN.md §5)
const STATUS_SERIES = [
  { key: "paid", color: "var(--primary)" },
  { key: "pending", color: "var(--warning)" },
  { key: "closed", color: "var(--chart-4)" },
  { key: "refunded", color: "var(--chart-3)" },
] as const;

function statusBucket(o: Order, now: number): (typeof STATUS_SERIES)[number]["key"] {
  if (o.status === "paid") return "paid";
  if (o.status === "refunded") return "refunded";
  // pending yang sudah lewat batas waktu dihitung kedaluwarsa (backend meng-expire saat order disentuh)
  if (o.status === "pending_payment" && (!o.expires_at || new Date(o.expires_at).getTime() > now)) return "pending";
  return "closed";
}

export function OrderStatusCard({ now }: { now: number }) {
  const t = useTranslations("Account.home.status");
  const { orders } = useAccountData();

  let body;
  if (orders.loading || now === 0) {
    body = <Skeleton className="mt-5 h-5 w-full rounded-full" />;
  } else if (orders.error !== undefined || !orders.data) {
    body = <SectionError resource={orders} />;
  } else if (orders.data.length === 0) {
    body = <p className="mt-3 text-sm text-muted-foreground">{t("empty")}</p>;
  } else {
    const counts = Object.fromEntries(STATUS_SERIES.map((s) => [s.key, 0])) as Record<(typeof STATUS_SERIES)[number]["key"], number>;
    for (const o of orders.data) counts[statusBucket(o, now)]++;
    const visible = STATUS_SERIES.filter((s) => counts[s.key] > 0);
    // Bklit memakai domain total×1.1 lalu nice(). Porsi dijumlah 90.9 -> domain tepat 100, jadi bar mengisi 90.9% lebar
    // chart; chart dirender 110% lebar di dalam wrapper overflow-hidden supaya ujung bar tepat di tepi kartu.
    // Jumlah sebenarnya tampil di legenda.
    const share = Object.fromEntries(STATUS_SERIES.map((s) => [s.key, (counts[s.key] / orders.data!.length) * 90.9]));
    body = (
      <>
        <div className="mt-4 overflow-hidden" role="img" aria-label={t("aria", { paid: counts.paid, pending: counts.pending, closed: counts.closed, refunded: counts.refunded })}>
          <BarChart
            data={[{ name: "orders", ...share }]}
            xDataKey="name"
            orientation="horizontal"
            stacked
            stackGap={3}
            aspectRatio="44 / 1"
            margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
            barGap={0}
            className="min-h-4 w-[110%] max-w-none"
          >
            {visible.map((s) => (
              <Bar key={s.key} dataKey={s.key} fill={s.color} lineCap={6} fadedOpacity={1} />
            ))}
          </BarChart>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {STATUS_SERIES.map((s) => (
            <li key={s.key} className="inline-flex items-center gap-2 rounded-full border border-border bg-card/50 py-1 pl-2 pr-3 text-[12px] text-foreground">
              <span className="size-2 rounded-full" style={{ background: s.color }} aria-hidden />
              {t(s.key)}
              <span className="font-semibold tabular-nums">{counts[s.key]}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <GlassCard className="p-5">
      <CardTitle
        action={
          <Link href="/orders" className="text-[12.5px] font-medium text-muted-foreground hover:text-foreground">
            {t("all")}
          </Link>
        }
      >
        {t("title")}
      </CardTitle>
      {body}
    </GlassCard>
  );
}

// ---------------------------------------------------------------- pesanan terbaru

export function RecentOrdersCard() {
  const t = useTranslations("Account.home.recent");
  const to = useTranslations("Orders");
  const format = useFormatter();
  const { orders } = useAccountData();
  const rows = (orders.data ?? []).slice(0, 5);

  return (
    <GlassCard className="overflow-hidden">
      <div className="px-5 pt-5">
        <CardTitle
          action={
            rows.length > 0 && (
              <Link href="/orders" className="inline-flex items-center gap-1 text-[12.5px] font-medium text-muted-foreground hover:text-foreground">
                {t("all")}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )
          }
        >
          {t("title")}
        </CardTitle>
      </div>
      {orders.loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : orders.error !== undefined ? (
        <SectionError resource={orders} />
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center px-6 pb-8 pt-6 text-center">
          <Receipt className="h-7 w-7 text-muted-foreground" />
          <p className="mt-2 text-sm font-semibold text-foreground">{t("emptyTitle")}</p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">{t("emptyDescription")}</p>
        </div>
      ) : (
        <div className="mt-3">
          <div className="hidden grid-cols-[minmax(0,1fr)_auto_112px] gap-6 border-y border-border px-5 py-2 text-[11.5px] font-medium text-muted-foreground md:grid">
            <span>{t("colEvent")}</span>
            <span>{t("colStatus")}</span>
            <span className="text-right">{t("colTotal")}</span>
          </div>
          <ul className="divide-y divide-border">
            {rows.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/orders/${o.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-foreground/[0.03] md:grid-cols-[minmax(0,1fr)_auto_112px] md:gap-x-6 md:py-4"
                >
                  <span className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                    <span className="relative size-9 shrink-0 overflow-hidden rounded-lg">
                      <EventPoster src={o.poster_url} title={o.event_title || to("eventUnavailable")} size="sm" className="h-full w-full object-cover" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-foreground">{o.event_title || to("eventUnavailable")}</span>
                      <span className="block truncate text-[12px] text-muted-foreground">
                        {to("code", { id: o.id })}
                        {` · ${format.dateTime(new Date(o.created_at), { day: "numeric", month: "short", year: "numeric", timeZone: JKT })}`}
                        {o.category_name && ` · ${o.category_name}`}
                        {` · ${to("quantity", { count: o.quantity })}`}
                      </span>
                    </span>
                  </span>
                  <span className="col-start-1 row-start-2 justify-self-start pl-12 md:col-start-auto md:row-start-auto md:pl-0">
                    <OrderStatusBadge status={o.status} className="whitespace-nowrap" />
                  </span>
                  <span className="col-start-2 row-start-2 text-right text-[13px] font-semibold tabular-nums text-foreground md:col-start-auto md:row-start-auto">
                    {formatIDR(Number(o.total_price))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </GlassCard>
  );
}

// ---------------------------------------------------------------- artis diikuti & rekomendasi

export function ForYouCard({ concerts, now }: { concerts: ApiResource<Concert[]>; now: number }) {
  const t = useTranslations("Account.home.forYou");
  const format = useFormatter();
  const { favorites, tickets } = useAccountData();
  const artists = favorites.data?.artists ?? [];

  // rekomendasi: konser mendatang yang masih dijual, artis yang diikuti didahulukan, konser yang tiketnya sudah dimiliki dilewati
  const owned = new Set((tickets.data ?? []).map((tk: Ticket) => tk.event_id));
  const followed = new Set(artists.map((a) => a.name.toLowerCase()));
  const picks = (concerts.data ?? [])
    .filter((c) => now > 0 && isUpcoming(c.date, now) && !owned.has(c.id) && (c.sales_status ?? "open") === "open")
    .sort((a, b) => {
      const fa = followed.has(a.artist_name?.toLowerCase()) ? 0 : 1;
      const fb = followed.has(b.artist_name?.toLowerCase()) ? 0 : 1;
      return fa - fb || new Date(a.date).getTime() - new Date(b.date).getTime();
    })
    .slice(0, 3);

  return (
    <GlassCard id="favorites" className="scroll-mt-6 p-5">
      <CardTitle>{t("artistsTitle")}</CardTitle>
      {favorites.loading ? (
        <div className="mt-4 flex gap-2">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full" />
          ))}
        </div>
      ) : favorites.error !== undefined ? (
        <SectionError resource={favorites} />
      ) : artists.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-[13px] text-muted-foreground">
          <Heart className="h-3.5 w-3.5 shrink-0" />
          {t("artistsEmpty")}
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2">
          {artists.map((a) => (
            <li key={a.id} className="inline-flex items-center gap-2 rounded-full border border-border bg-card/50 py-1 pl-1 pr-3 text-[12.5px] text-foreground">
              {a.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- foto artis dari backend
                <img src={a.photo_url} alt="" className="size-6 rounded-full object-cover" />
              ) : (
                <span aria-hidden className="flex size-6 items-center justify-center rounded-full bg-foreground/[0.08] text-[11px] font-semibold">
                  {a.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="max-w-[9rem] truncate font-medium">{a.name}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t("picksTitle")}</p>
        {concerts.loading || now === 0 ? (
          <div className="mt-3 space-y-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : concerts.error !== undefined ? (
          <SectionError resource={concerts} />
        ) : picks.length === 0 ? (
          <p className="mt-2 text-[13px] text-muted-foreground">{t("picksEmpty")}</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {picks.map((c) => (
              <li key={c.id}>
                <Link href={`/concerts/${c.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-foreground/[0.04]">
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-lg">
                    <EventPoster src={c.poster_url} title={c.title} size="sm" className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium text-foreground">{c.title}</span>
                    <span className="flex items-center gap-1 truncate text-[12px] text-muted-foreground">
                      <Clock3 className="h-3 w-3 shrink-0" />
                      {format.dateTime(new Date(c.date), { day: "numeric", month: "short", timeZone: JKT })}
                      {" · "}
                      {c.venue}
                    </span>
                  </span>
                  {c.min_price != null && (
                    <span className="shrink-0 text-[12.5px] font-semibold tabular-nums text-foreground">{formatIDR(Number(c.min_price))}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </GlassCard>
  );
}
