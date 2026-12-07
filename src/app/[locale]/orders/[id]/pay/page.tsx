"use client";

import { useEffect, useState, use, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useFormatter, useTranslations } from "next-intl";
import { AlertCircle, Check, CircleCheck, Copy, FlaskConical, Landmark, Loader2, QrCode, Ticket, Wallet } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { PaymentConfirmation } from "@/components/payment/payment-confirmation";
import { PaymentLoading } from "@/components/payment/payment-parts";
import Footer from "@/components/landing/footer";
import { CheckoutHeader } from "@/components/checkout/checkout-header";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { EventArtwork } from "@/components/concerts/event-poster";
import { ApiError, apiGet, apiPost, getAuthToken } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { EWALLETS, SUPPORTED_METHODS, VA_BANKS, dummyVaNumber, orderGrandTotal, usePaymentConfig, type SimulatedMethod } from "@/lib/payment-config";
import { formatIDR } from "@/lib/price";
import { cn } from "@/lib/utils";
import { useApiResource } from "@/hooks/use-api-resource";
import { formatCountdown, useNow } from "@/hooks/use-now";
import type { Order } from "@/types/type";

/**
 * Halaman bayar setelah "Bayar Sekarang" di Detail Pesanan.
 *  - PAYMENT_MODE=midtrans: Konfirmasi Pembayaran (transaksi Midtrans asli, status dari backend)
 *  - PAYMENT_MODE=simulation: halaman demo di bawah
 */
export default function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const config = usePaymentConfig();
  useEffect(() => {
    if (!getAuthToken()) router.push("/auth/login");
  }, [router]);
  if (config.data?.mode === "midtrans") return <PaymentConfirmation id={id} />;
  if (config.data?.mode === "simulation") return <SimulatedPaymentPage id={id} />;
  return <PaymentLoading error={config.loading ? null : config.error} onRetry={config.reload} />;
}

/**
 * Halaman bayar mode simulasi (PAYMENT_MODE=simulation): pilihan metode & nomor VA hanya tampilan,
 * "Bayar sekarang" memanggil POST /payments/:orderId/simulate yang melunasi order lewat jalur yang sama
 * dengan Midtrans & verifikasi manual.
 */
function SimulatedPaymentPage({ id }: { id: string }) {
  const t = useTranslations("Payment");
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const config = usePaymentConfig();
  const orderRes = useApiResource(`order-${id}`, () => apiGet<Order>(`/orders/${id}`));
  const order = orderRes.data ?? null;

  // metode yang dipilih di Detail Pesanan checkout (?method=), default VA BCA
  const preselected = useSearchParams().get("method");
  const [method, setMethod] = useState<SimulatedMethod>(() =>
    SUPPORTED_METHODS.find((m) => m === preselected) ?? "va_bca"
  );
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const mode = config.data?.mode;

  const expiresAtMs = order?.expires_at ? Date.parse(order.expires_at) : NaN;
  const ticking = order?.status === "pending_payment" && Number.isFinite(expiresAtMs);
  const now = useNow(1000, ticking);
  const remainingMs = ticking ? Math.max(0, expiresAtMs - now) : 0;
  const status = ticking && remainingMs <= 0 ? "expired" : order?.status;

  async function pay() {
    setPaying(true);
    setPayError(null);
    try {
      await apiPost(`/payments/${id}/simulate`, { method });
      orderRes.reload();
    } catch (err) {
      // sudah lunas (tab lain / klik ganda) atau kedaluwarsa: muat ulang supaya status terbaru tampil
      if (err instanceof ApiError && (err.code === "ORDER_ALREADY_PAID" || err.code === "ORDER_EXPIRED")) orderRes.reload();
      setPayError(errorMessage(err));
    } finally {
      setPaying(false);
    }
  }

  async function copyVa(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard ditolak browser: nomor tetap terlihat */
    }
  }

  if (!order || !config.data || mode === "midtrans") {
    const error = orderRes.error ?? config.error;
    return (
      <div className="min-h-screen bg-surface">
        <CheckoutHeader step={4} />
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6">
          {error && !orderRes.loading && !config.loading ? (
            <ErrorState
              error={error}
              onRetry={() => {
                orderRes.reload();
                config.reload();
              }}
            />
          ) : (
            <LoadingState label={t("loading")} />
          )}
        </div>
      </div>
    );
  }

  const total = formatIDR(orderGrandTotal(order));
  const when = order.event_date
    ? format.dateTime(new Date(order.event_date), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })
    : null;

  if (status !== "pending_payment") {
    return (
      <div className="min-h-screen bg-surface">
        <CheckoutHeader step={4} />
        <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
          <OutcomeCard orderId={order.id} eventId={order.event_id} status={status ?? order.status} total={total} />
        </main>
        <Footer />
      </div>
    );
  }

  const isVa = (VA_BANKS as readonly string[]).includes(method);
  const va = isVa ? dummyVaNumber(method as (typeof VA_BANKS)[number], order.id) : "";
  const labelCls = "font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground";

  const payButton = (className?: string) => (
    <button
      type="button"
      onClick={pay}
      disabled={paying}
      className={cn(
        "flex items-center justify-center gap-2 rounded-lg bg-primary text-sm font-bold text-primary-foreground transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-muted-foreground/70",
        className
      )}
    >
      {paying && <Loader2 className="h-4 w-4 animate-spin" />}
      {paying ? t("paying") : t("payNow")}
    </button>
  );

  return (
    <div className="min-h-screen bg-surface">
      <CheckoutHeader step={4} />

      <main className="mx-auto max-w-[1280px] px-4 pb-40 pt-6 sm:px-6 lg:pb-12">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">{t("title")}</h1>
          <DemoBadge />
        </div>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{t("orderNumber", { id: order.id })}</p>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 lg:col-span-8">
            <div
              role="timer"
              aria-label={t("timeLeft")}
              className="flex items-center justify-between gap-3 rounded-xl bg-info-subtle px-4 py-2.5 text-sm text-foreground"
            >
              <span className="font-medium">{t("payBefore")}</span>
              <span className={cn("font-mono text-base font-bold", remainingMs < 60_000 ? "text-destructive" : "text-info")}>
                {formatCountdown(remainingMs)}
              </span>
            </div>

            <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
              <h2 className="font-display text-lg font-bold text-foreground">{t("chooseMethod")}</h2>
              <div className="mt-4 space-y-5" role="radiogroup" aria-label={t("chooseMethod")}>
                <MethodGroup icon={<Landmark className="h-4 w-4" />} title={t("groups.va")}>
                  {VA_BANKS.map((m) => (
                    <MethodOption key={m} value={m} selected={method === m} onSelect={setMethod} label={t(`banks.${m}`)} />
                  ))}
                </MethodGroup>
                <MethodGroup icon={<QrCode className="h-4 w-4" />} title={t("groups.qris")}>
                  <MethodOption value="qris" selected={method === "qris"} onSelect={setMethod} label={t("methods.qris")} />
                </MethodGroup>
                <MethodGroup icon={<Wallet className="h-4 w-4" />} title={t("groups.ewallet")}>
                  {EWALLETS.map((m) => (
                    <MethodOption key={m} value={m} selected={method === m} onSelect={setMethod} label={t(`methods.${m}`)} />
                  ))}
                </MethodGroup>
              </div>
            </section>

            <section className="rounded-xl border border-border bg-background p-4 sm:p-6" aria-live="polite">
              <h2 className="font-display text-lg font-bold text-foreground">{t("howTo", { method: t(`methods.${method}`) })}</h2>
              {isVa ? (
                <div className="mt-4 space-y-3">
                  <p className={labelCls}>{t("vaNumber")}</p>
                  <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-border bg-surface px-4 py-3">
                    <span className="min-w-0 break-all font-mono text-xl font-bold tracking-wider text-foreground sm:text-2xl">{va}</span>
                    <button
                      type="button"
                      onClick={() => copyVa(va)}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-surface"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? t("copied") : t("copy")}
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/85">{t("vaSteps")}</p>
                </div>
              ) : method === "qris" ? (
                <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                  <div className="rounded-xl border border-border bg-background p-3">
                    <QRCodeSVG value={`WAVY-DEMO-QRIS-${order.id}`} size={168} level="M" aria-label={t("qrisAlt")} />
                  </div>
                  <p className="text-sm leading-relaxed text-foreground/85">{t("qrisSteps")}</p>
                </div>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-foreground/85">{t("ewalletSteps", { method: t(`methods.${method}`) })}</p>
              )}
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/5 px-4 py-3">
                <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <p className="text-xs leading-relaxed text-foreground/85">{t("demoNotice")}</p>
              </div>
              {payError && (
                <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
                  {payError}
                </p>
              )}
            </section>
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-[72px] rounded-xl border border-border bg-background p-5">
              <h2 className={labelCls}>{t("summary")}</h2>
              <div className="mt-3 flex gap-3">
                <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-md">
                  <EventArtwork poster={order.poster_url} banner={order.banner_url} title={order.event_title || ""} alt="" size="sm" ratio={3 / 4} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-snug text-foreground">{order.event_title}</p>
                  {when && <p className="mt-1 font-mono text-[11px] text-muted-foreground">{when}</p>}
                  {order.venue && <p className="mt-0.5 text-xs text-muted-foreground">{order.venue}</p>}
                </div>
              </div>
              <div className="my-3 h-px bg-border" />
              <div className="flex items-start gap-2.5">
                <Ticket className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{order.category_name}</p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">{t("ticketCount", { count: order.quantity })}</p>
                </div>
              </div>
              <div className="my-3 border-t border-dashed border-border" />
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">{t("total")}</span>
                <span className="font-mono text-base font-bold text-foreground">{total}</span>
              </div>
              {payButton("mt-4 w-full py-3")}
              <Link href={`/orders/${order.id}`} className="mt-3 block text-center text-xs font-semibold text-muted-foreground hover:text-foreground">
                {t("backToOrder")}
              </Link>
            </div>
          </aside>
        </div>
      </main>

      {/* Mobile: total + tombol bayar di bar bawah */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("total")}</p>
            <p className="truncate font-mono text-lg font-bold leading-tight text-foreground">{total}</p>
          </div>
          {payButton("h-11 shrink-0 px-5")}
        </div>
      </div>

      <Footer />
    </div>
  );
}

function DemoBadge() {
  const t = useTranslations("Payment");
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-warning">
      <FlaskConical className="h-3 w-3" />
      {t("demoBadge")}
    </span>
  );
}

function MethodGroup({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        {icon}
        {title}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{children}</div>
    </div>
  );
}

function MethodOption({
  value,
  label,
  selected,
  onSelect,
}: {
  value: SimulatedMethod;
  label: string;
  selected: boolean;
  onSelect: (m: SimulatedMethod) => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onSelect(value)}
      className={cn(
        "flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition",
        selected ? "border-primary bg-primary/5 text-foreground" : "border-border bg-background text-foreground/85 hover:bg-surface"
      )}
    >
      <span className="min-w-0 truncate">{label}</span>
      {selected && <Check className="h-4 w-4 shrink-0 text-primary" />}
    </button>
  );
}

function OutcomeCard({ orderId, eventId, status, total }: { orderId: number; eventId: number; status: string; total: string }) {
  const t = useTranslations("Payment");
  if (status === "paid") {
    return (
      <div role="status" className="rounded-xl border border-border bg-background p-6 text-center sm:p-8">
        <CircleCheck className="mx-auto h-12 w-12 text-success" />
        <h1 className="mt-3 font-display text-xl font-bold text-foreground">{t("success.title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("success.body", { id: orderId, total })}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/tickets"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:brightness-110"
          >
            <Ticket className="h-4 w-4" />
            {t("success.openTickets")}
          </Link>
          <Link
            href={`/orders/${orderId}`}
            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground hover:bg-surface"
          >
            {t("success.orderDetail")}
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div role="status" className="rounded-xl border border-border bg-background p-6 sm:p-8">
      <div className="flex items-center gap-2 text-base font-bold text-foreground">
        <AlertCircle className="h-5 w-5 shrink-0 text-muted-foreground" />
        {status === "expired" ? t("closed.expiredTitle") : t("closed.title")}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{status === "expired" ? t("closed.expiredBody") : t("closed.body")}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={`/concerts/${eventId}`}
          className="inline-flex rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:brightness-110"
        >
          {t("closed.orderAgain")}
        </Link>
        <Link
          href={`/orders/${orderId}`}
          className="inline-flex rounded-lg border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface"
        >
          {t("backToOrder")}
        </Link>
      </div>
    </div>
  );
}
