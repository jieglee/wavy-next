"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { CircleCheck, CircleAlert, Ticket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CheckoutTopBar, TimeUpModal } from "@/components/checkout/checkout-chrome";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { CHANNEL_LOGOS, splitCountdown } from "@/lib/payment-session";
import { orderGrandTotal } from "@/lib/payment-config";
import { formatIDR } from "@/lib/price";
import { cn } from "@/lib/utils";
import { useRouter } from "@/i18n/navigation";
import type { Order, OrderStatus } from "@/types/type";

// Bagian bersama halaman Konfirmasi Pembayaran & Instruksi Pembayaran (gaya Loket, token Wavy).

export function PaymentShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-dvh bg-background">
      <CheckoutTopBar />
      <main className={cn("mx-auto px-4 pb-16 pt-6 sm:px-6 lg:pt-8", wide ? "max-w-[1200px]" : "max-w-[640px]")}>{children}</main>
    </div>
  );
}

export function PaymentLoading({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations("PaymentFlow");
  return (
    <PaymentShell>
      {error ? <ErrorState error={error} onRetry={onRetry} /> : <LoadingState label={t("loading")} />}
    </PaymentShell>
  );
}

/** "Langkah 3 dari 3 • <label>" seperti Detail Pesanan */
export function StepLine({ label }: { label: string }) {
  const tl = useTranslations("Checkout.layout");
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-foreground">
      <span>{tl.rich("stepOfLong", { step: 3, total: 3, muted: (c) => <span className="text-muted-foreground">{c}</span> })}</span>
      <span aria-hidden className="h-1 w-1 rounded-full bg-primary" />
      <span className="font-semibold">{label}</span>
    </p>
  );
}

const STATUS_TONE: Record<OrderStatus, string> = {
  pending_payment: "bg-highlight text-highlight-foreground",
  paid: "bg-success/10 text-success",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
  rejected: "bg-destructive/10 text-destructive",
  refunded: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("PaymentFlow.status");
  return (
    <span className={cn("inline-flex items-center rounded-md px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider", STATUS_TONE[status])}>
      {t(status)}
    </span>
  );
}

export function ChannelLogos({ channel, className }: { channel: string | null | undefined; className?: string }) {
  const logos = channel ? CHANNEL_LOGOS[channel] : undefined;
  if (!logos) return null;
  return (
    <span className={cn("flex items-center gap-2", className)}>
      {logos.map((l) => (
        <Image key={l.src} src={l.src} alt={l.alt} width={64} height={24} className="h-5 w-auto object-contain" />
      ))}
    </span>
  );
}

/** Nama kanal dari teks checkout yang sudah ada; kanal kosong = "semua kanal Midtrans" */
export function useChannelName() {
  const tl = useTranslations("Checkout.layout.channels");
  return (channel: string | null | undefined) => (channel && tl.has(channel as never) ? tl(channel as never) : "Midtrans");
}

/** Kotak hitung mundur jam : menit : detik + batas bayar */
export function CountdownCard({ remainingMs, deadline }: { remainingMs: number; deadline: string | null }) {
  const t = useTranslations("PaymentFlow");
  const parts = splitCountdown(remainingMs);
  const urgent = remainingMs < 60_000;
  return (
    <section role="timer" aria-label={`${t("timeLeft")} ${parts.hours}:${parts.minutes}:${parts.seconds}`} className="rounded-xl border border-border bg-background p-5 text-center shadow-sm sm:p-6">
      <p className="text-sm font-medium text-muted-foreground">{t("timeLeft")}</p>
      <div className="mt-3 flex items-start justify-center gap-2 sm:gap-3">
        {(["hours", "minutes", "seconds"] as const).map((k, i) => (
          <div key={k} className="flex items-start gap-2 sm:gap-3">
            {i > 0 && <span aria-hidden className="pt-2 font-mono text-2xl font-bold text-muted-foreground">:</span>}
            <div className="flex flex-col items-center">
              <span className={cn("flex h-14 w-14 items-center justify-center rounded-lg font-mono text-2xl font-bold sm:h-16 sm:w-16 sm:text-3xl", urgent ? "bg-destructive/10 text-destructive" : "bg-info-subtle text-info")}>
                {parts[k]}
              </span>
              <span className="mt-1.5 text-[11px] font-medium text-muted-foreground">{t(`units.${k}`)}</span>
            </div>
          </div>
        ))}
      </div>
      {deadline && <p className="mt-4 text-xs text-muted-foreground sm:text-sm">{t("deadline", { date: deadline })}</p>}
    </section>
  );
}

function Row({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className={strong ? "font-semibold text-foreground" : "text-muted-foreground"}>{label}</span>
      <span className={cn("text-right font-mono", strong ? "text-base font-bold text-foreground" : "text-foreground")}>{value}</span>
    </div>
  );
}

/** Rincian harga dari order backend (total_price, platform_fee, protection_fee, grand_total). */
export function PriceBreakdown({ order }: { order: Order }) {
  const t = useTranslations("PaymentFlow");
  const subtotal = Number(order.total_price);
  const platform = Number(order.platform_fee ?? 0);
  const protection = Number(order.protection_fee ?? 0);
  return (
    <div className="space-y-2.5">
      <div>
        <p className="text-sm font-semibold text-foreground">{order.event_title}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {order.category_name} · {t("ticketCount", { count: order.quantity })}
        </p>
      </div>
      <Row label={t("ticketPrice")} value={`${formatIDR(subtotal / Math.max(1, order.quantity))} × ${order.quantity}`} />
      <Row label={t("subtotal")} value={formatIDR(subtotal)} />
      {platform > 0 && <Row label={t("platformFee")} value={formatIDR(platform)} />}
      {protection > 0 && <Row label={t("protectionFee")} value={formatIDR(protection)} />}
      <div className="border-t border-dashed border-border pt-2.5">
        <Row label={t("grandTotal")} value={formatIDR(orderGrandTotal(order))} strong />
      </div>
    </div>
  );
}

export function OrderSummaryCard({ order }: { order: Order }) {
  const t = useTranslations("PaymentFlow");
  return (
    <aside className="rounded-xl border border-border bg-background p-5 shadow-sm lg:sticky lg:top-[88px]">
      <h2 className="font-display text-lg font-bold text-foreground">{t("summary")}</h2>
      <div className="mt-4 space-y-2.5">
        <Row label={t("invoice")} value={`#${order.id}`} />
        <Row label={t("totalPayment")} value={formatIDR(orderGrandTotal(order))} />
      </div>
      <div className="my-4 h-px bg-border" />
      <PriceBreakdown order={order} />
      {order.full_name && (
        <>
          <div className="my-4 h-px bg-border" />
          <h3 className="text-sm font-semibold text-foreground">{t("buyer")}</h3>
          <dl className="mt-2 space-y-1 text-sm text-muted-foreground">
            <dd className="text-foreground">{order.full_name}</dd>
            {order.email && <dd className="break-all">{order.email}</dd>}
            {order.phone && <dd>{order.phone.startsWith("62") ? `+${order.phone}` : order.phone}</dd>}
          </dl>
        </>
      )}
    </aside>
  );
}

/** Order lunas: konfirmasi tiket. Order batal / gagal / refund: status apa adanya. */
export function FinalState({ order, status }: { order: Order; status: OrderStatus }) {
  const t = useTranslations("PaymentFlow");
  if (status === "paid") {
    return (
      <section role="status" className="rounded-xl border border-border bg-background p-6 text-center shadow-sm sm:p-8">
        <CircleCheck className="mx-auto h-12 w-12 text-success" />
        <h1 className="mt-3 font-display text-xl font-bold text-foreground sm:text-2xl">{t("paid.title")}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{t("paid.body", { id: order.id })}</p>
        <div className="mt-6 flex flex-col gap-2.5">
          <Link href="/tickets" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-info px-5 text-sm font-semibold text-info-foreground hover:brightness-110">
            <Ticket className="h-4 w-4" />
            {t("paid.tickets")}
          </Link>
          <Link href={`/orders/${order.id}`} className="inline-flex h-12 items-center justify-center rounded-xl border border-input bg-background px-5 text-sm font-semibold text-foreground hover:bg-surface">
            {t("paid.order")}
          </Link>
        </div>
      </section>
    );
  }
  const key = status === "cancelled" || status === "rejected" || status === "refunded" ? status : null;
  return (
    <section role="status" className="rounded-xl border border-border bg-background p-6 shadow-sm sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 font-semibold text-foreground">
          <CircleAlert className="h-5 w-5 text-muted-foreground" />
          {t("statusLabel")}
        </span>
        <StatusBadge status={status} />
      </div>
      {key && <p className="mt-3 text-sm text-muted-foreground">{t(`closed.${key}`)}</p>}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <Link href={`/concerts/${order.event_id}`} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-info px-4 text-sm font-semibold text-info-foreground hover:brightness-110">
          {t("closed.again")}
        </Link>
        <Link href={`/orders/${order.id}`} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-input px-4 text-sm font-semibold text-foreground hover:bg-surface">
          {t("paid.order")}
        </Link>
      </div>
    </section>
  );
}

/** Modal waktu habis yang sama dengan checkout; hanya untuk status "expired" yang sudah dikonfirmasi server. */
export function ExpiredModal({ href }: { href: string }) {
  const router = useRouter();
  return <TimeUpModal onRestart={() => router.replace(href)} />;
}
