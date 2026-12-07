"use client";

import { useEffect, useRef, useState, use } from "react";
import { useRouter } from "@/i18n/navigation";
import {
  Clock,
  AlertCircle,
  Info,
  Ticket,
  RefreshCw,
  CreditCard,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiGet, getAuthToken } from "@/lib/api";
import { MIDTRANS_ENABLED } from "@/lib/midtrans";
import { orderGrandTotal, usePaymentConfig } from "@/lib/payment-config";
import { PayNowButton } from "@/components/orders/pay-now-button";
import { CancelOrderButton } from "@/components/orders/cancel-order-button";
import { ResendWhatsAppButton } from "@/components/orders/resend-whatsapp-button";
import { useErrorMessage } from "@/lib/error-message";
import { useFormatter, useTranslations } from "next-intl";
import { seatLabelArgs } from "@/lib/venue/seat-label";
import { ArrowLeft } from "lucide-react";
import { formatIDR } from "@/lib/price";
import { useApiResource } from "@/hooks/use-api-resource";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { formatCountdown, useNow } from "@/hooks/use-now";
import type { Order } from "@/types/type";
import { EventArtwork } from "@/components/concerts/event-poster";

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const tOrder = useTranslations("OrderDetail");
  const tv = useTranslations("Venue.seat");
  const format = useFormatter();

  const orderRes = useApiResource(`order-${id}`, () => apiGet<Order>(`/orders/${id}`));
  const order = orderRes.data ?? null;

  // Countdown ke expires_at (bukan angka tetap). Lewat batas -> tampil expired, sama dengan
  // aturan lazy expiry backend (pending & expires_at <= now dianggap expired).
  const expiresAtMs = order?.expires_at ? Date.parse(order.expires_at) : NaN;
  const ticking = order?.status === "pending_payment" && Number.isFinite(expiresAtMs);
  const now = useNow(1000, ticking);
  const remainingMs = ticking ? Math.max(0, expiresAtMs - now) : 0;
  const status = ticking && remainingMs <= 0 ? "expired" : order?.status;

  useEffect(() => {
    if (!getAuthToken()) router.push("/auth/login");
  }, [router]);

  const errorMessage = useErrorMessage();
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const config = usePaymentConfig();
  const mode = config.data?.mode;
  const snapEnabled = mode === "midtrans" && MIDTRANS_ENABLED;

  // Tanya status pembayaran ke backend (yang meneruskan ke Midtrans, GET /v2/{order_id}/status) lalu muat ulang order.
  const handleRefresh = async () => {
    setChecking(true);
    setCheckError(null);
    try {
      await apiGet(`/orders/${id}/payment-status`);
    } catch (err) {
      setCheckError(errorMessage(err));
    } finally {
      setChecking(false);
      orderRes.reload();
    }
  };

  // Mode midtrans: webhook tidak sampai ke localhost, jadi cek status sekali saat customer kembali ke halaman ini.
  const synced = useRef(false);
  const pendingOnLoad = order?.status === "pending_payment";
  useEffect(() => {
    if (mode !== "midtrans" || !pendingOnLoad || synced.current) return;
    synced.current = true;
    void handleRefresh();
    // handleRefresh hanya perlu dipanggil sekali per kunjungan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, pendingOnLoad]);

  if (!order) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="py-6">
          {orderRes.loading ? (
            <LoadingState label={tOrder("loading")} />
          ) : (
            <ErrorState error={orderRes.error} onRetry={orderRes.reload} />
          )}
        </div>
      </div>
    );
  }

  const isPaid = status === "paid";
  const isPending = status === "pending_payment";
  // pembayaran Midtrans yang tidak menerbitkan tiket (terlambat / ganda): satu kotak per pembayaran.
  // Pembayaran terlambat menggantikan blok expired/batal; pembayaran ganda tampil di samping tiket yang tetap berlaku.
  const refunds = order.refunds ?? [];
  const lateRefund = refunds.some((r) => r.reason !== "duplicate");
  const isExpired = status === "expired" && !lateRefund;
  const isCancelled = status === "cancelled" && !lateRefund;

  return (
    <div className="mx-auto max-w-3xl">
      <section>
        <Link href="/orders" className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          {tOrder("back")}
        </Link>
        <div className="space-y-6">
          {/* Header Card */}
          <div className="rounded-[18px] border border-glass-border bg-card p-5 shadow-sm shadow-foreground/[0.03] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
              <div>
                <span className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{tOrder("number")}</span>
                <h1 className="font-mono text-2xl font-extrabold text-foreground">#{order.id}</h1>
              </div>

              {/* Status Badge */}
              <OrderStatusBadge status={status ?? order.status} className="px-4 py-1.5 text-xs" />
            </div>

            {/* Countdown ke batas bayar (order pending) */}
            {isPending && ticking && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warning/30 bg-warning/5 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-warning">
                  <Clock className="h-4 w-4 shrink-0 text-warning" />
                  <span>{tOrder("payBefore")}</span>
                </div>
                <div
                  role="timer"
                  aria-label={tOrder("timeLeft")}
                  className={`font-mono text-lg font-extrabold ${remainingMs < 60_000 ? "text-destructive" : "text-warning"}`}
                >
                  {formatCountdown(remainingMs)}
                </div>
              </div>
            )}

            {/* Pembayaran yang perlu dikembalikan: status selalu tampil; pesan admin/EO bila ada */}
            {refunds.map((r) => {
              const handled = !!r.handled_at;
              const title = handled ? "refundHandledTitle" : r.reason === "duplicate" ? "refundDuplicateTitle" : "refundRequiredTitle";
              const body = handled ? "refundHandledBody" : r.reason === "duplicate" ? "refundDuplicateBody" : "refundRequiredBody";
              return (
                <div key={r.id} role="status" className="mt-6 space-y-2 rounded-2xl border border-warning/30 bg-warning/5 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
                    {tOrder(title)}
                  </div>
                  <p className="text-xs text-muted-foreground">{tOrder(body)}</p>
                  <p className="font-mono text-xs font-semibold text-foreground">
                    {tOrder("refundAmount", { amount: formatIDR(Number(r.amount)) })}
                  </p>
                  {r.customer_message && (
                    <div className="rounded-lg border border-border bg-background p-3">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">{tOrder("refundMessage")}</p>
                      <p className="mt-1 whitespace-pre-line break-words text-sm text-foreground">{r.customer_message}</p>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Lewat batas waktu */}
            {isExpired && (
              <div role="status" className="mt-6 space-y-2 rounded-2xl border border-border bg-muted p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <AlertCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                  {tOrder("expiredTitle")}
                </div>
                <p className="text-xs text-muted-foreground">{tOrder("expiredBody")}</p>
                <Link
                  href={`/concerts/${order.event_id}`}
                  className="inline-flex rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
                >
                  {tOrder("orderAgain")}
                </Link>
              </div>
            )}

            {/* Dibatalkan customer */}
            {isCancelled && (
              <div role="status" className="mt-6 space-y-2 rounded-2xl border border-border bg-muted p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <AlertCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                  {tOrder("cancelledTitle")}
                </div>
                <p className="text-xs text-muted-foreground">{tOrder("cancelledBody")}</p>
                <Link
                  href={`/concerts/${order.event_id}`}
                  className="inline-flex rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
                >
                  {tOrder("orderAgain")}
                </Link>
              </div>
            )}

            {/* Order Items Summary */}
            <div className="mt-6 space-y-3">
              <h2 className="font-display text-sm font-bold text-foreground">{tOrder("summary")}</h2>
              <div className="rounded-2xl bg-surface p-4 border border-border space-y-2">
                <div className="flex gap-3 border-b border-border pb-3">
                  <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md">
                    <EventArtwork poster={order.poster_url} banner={order.banner_url} title={order.event_title || tOrder("eventUnavailable")} alt="" size="sm" ratio={3 / 4} />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    {order.event_title ? (
                      <Link href={`/concerts/${order.event_id}`} className="block font-display text-sm font-bold text-foreground hover:text-primary">
                        {order.event_title}
                      </Link>
                    ) : (
                      <p className="text-sm font-semibold text-muted-foreground">{tOrder("eventUnavailable")}</p>
                    )}
                    {(order.event_date || order.venue) && (
                      <p className="text-xs text-muted-foreground">
                        {order.event_date &&
                          format.dateTime(new Date(order.event_date), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}
                        {order.event_date && order.venue && " · "}
                        {order.venue}
                      </p>
                    )}
                  </div>
                </div>
                {order.category_name && (
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="font-bold text-foreground">{tOrder("category")}</span>
                    <span className="min-w-0 truncate text-right text-foreground">{order.category_name}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="font-bold text-foreground">{tOrder("quantity")}</span>
                  <span className="font-mono font-bold text-foreground">{tOrder("tickets", { count: order.quantity })}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{tOrder("subtotal")}</span>
                  <span className="font-mono text-foreground">{formatIDR(Number(order.total_price))}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{tOrder("serviceFee")}</span>
                  {Number(order.platform_fee ?? 0) > 0 ? (
                    <span className="font-mono text-foreground">{formatIDR(Number(order.platform_fee))}</span>
                  ) : (
                    <span className="font-mono font-bold uppercase text-success">{tOrder("free")}</span>
                  )}
                </div>
                {Number(order.protection_fee ?? 0) > 0 && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{tOrder("protection")}</span>
                    <span className="font-mono text-foreground">{formatIDR(Number(order.protection_fee))}</span>
                  </div>
                )}
                <div className="border-t border-border pt-2 flex justify-between text-base font-extrabold text-foreground">
                  <span>{tOrder("total")}</span>
                  <span className="font-mono text-lg text-primary">
                    {formatIDR(orderGrandTotal(order))}
                  </span>
                </div>
              </div>
            </div>

            {/* Data pemesan & pemegang tiket (NIK selalu ter-mask dari API) */}
            {(order.full_name || (order.holders?.length ?? 0) > 0) && (
              <div className="mt-6 space-y-3">
                <h2 className="font-display text-sm font-bold text-foreground">{tOrder("buyer.title")}</h2>
                <dl className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-surface p-4 text-sm sm:grid-cols-2">
                  {order.full_name && (
                    <div className="min-w-0">
                      <dt className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{tOrder("buyer.name")}</dt>
                      <dd className="mt-0.5 truncate text-foreground">{order.full_name}</dd>
                    </div>
                  )}
                  {order.phone && (
                    <div className="min-w-0">
                      <dt className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{tOrder("buyer.whatsapp")}</dt>
                      <dd className="mt-0.5 font-mono text-foreground">{order.phone.startsWith("62") ? `+${order.phone}` : order.phone}</dd>
                    </div>
                  )}
                  {order.holders && order.holders.length > 0 && (
                    <div className="min-w-0 sm:col-span-2">
                      <dt className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{tOrder("buyer.holders")}</dt>
                      <dd className="mt-1">
                        <ul className="space-y-1">
                          {order.holders.map((h) => (
                            <li key={h.position} className="flex flex-wrap justify-between gap-x-4 text-sm">
                              <span className="min-w-0 truncate text-foreground">
                                <span className="font-mono text-xs text-muted-foreground">{tOrder("buyer.ticket", { n: h.position })} · </span>
                                {h.full_name}
                                {seatLabelArgs(h) && (
                                  <span className="block font-mono text-xs text-primary">{tv("label", seatLabelArgs(h)!)}</span>
                                )}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">{h.id_number}</span>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            {/* Payment Method / Instructions if pending */}
            {isPending && (
              <div className="mt-8 space-y-4">
                <h2 className="font-display text-sm font-bold text-foreground">{tOrder("instructions")}</h2>
                
                <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                  <p className="text-xs text-muted-foreground">
                    {mode === "simulation" ? tOrder("paymentDemo") : snapEnabled ? tOrder("paymentOnline") : tOrder("paymentManual")}
                  </p>
                </div>

                {config.error ? (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    {errorMessage(config.error)}
                  </p>
                ) : null}
                {mode === "simulation" && (
                  <Link
                    href={`/orders/${order.id}/pay`}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-sm font-bold text-primary-foreground transition hover:brightness-110"
                  >
                    <CreditCard className="h-4 w-4" />
                    {tOrder("pay.cta")}
                  </Link>
                )}
                {snapEnabled && <PayNowButton orderId={order.id} onSettled={orderRes.reload} />}

                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={checking}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background py-3 text-sm font-semibold text-foreground hover:bg-surface disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
                  {tOrder("checkStatus")}
                </button>
                {checkError && (
                  <p role="alert" className="text-xs font-semibold text-destructive">
                    {checkError}
                  </p>
                )}
                {(snapEnabled || mode === "simulation") && <p className="text-[11px] text-muted-foreground">{tOrder("manualFallback")}</p>}

                <div className="border-t border-border pt-4">
                  <CancelOrderButton orderId={order.id} onSettled={orderRes.reload} />
                </div>
              </div>
            )}

            {/* Action buttons if paid */}
            {isPaid && (
              <div className="mt-8 space-y-3">
                <Link
                  href="/tickets"
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-center text-sm font-bold text-primary-foreground hover:brightness-110"
                >
                  <Ticket className="h-4 w-4" />
                  {tOrder("openTickets")}
                </Link>
                <ResendWhatsAppButton orderId={order.id} last={order.whatsapp_last} />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
