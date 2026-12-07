"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ChevronDown, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useErrorMessage } from "@/lib/error-message";
import { orderGrandTotal } from "@/lib/payment-config";
import { usePaymentSession } from "@/lib/payment-session";
import { formatIDR } from "@/lib/price";
import { cn } from "@/lib/utils";
import {
  ChannelLogos, CountdownCard, ExpiredModal, FinalState, PaymentLoading, PaymentShell, PriceBreakdown, StatusBadge, StepLine, useChannelName,
} from "./payment-parts";

/**
 * Konfirmasi Pembayaran (mode midtrans), tujuan setelah "Bayar Sekarang" di Detail Pesanan.
 * Hitung mundur + status + kode pemesanan + total; Payment Link membuka instruksi asli dari Midtrans:
 * QRIS / BCA VA / GoPay -> halaman Instruksi Pembayaran Wavy, kartu & kanal Snap -> halaman Midtrans (redirect_url).
 */
export function PaymentConfirmation({ id }: { id: string }) {
  const t = useTranslations("PaymentFlow");
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const channelName = useChannelName();
  const s = usePaymentSession(id);
  const [open, setOpen] = useState(false);

  if (!s.order || !s.status) return <PaymentLoading error={s.loading ? null : s.loadError} onRetry={s.reload} />;
  const { order, status, details } = s;

  if (status !== "pending_payment" && status !== "expired") {
    return (
      <PaymentShell>
        <StepLine label={t("stepConfirm")} />
        <div className="mt-5">
          <FinalState order={order} status={status} />
        </div>
      </PaymentShell>
    );
  }

  const channel = details?.channel ?? order.payment_channel ?? null;
  const deadline = s.expiresAt
    ? format.dateTime(new Date(s.expiresAt), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })
    : null;
  const linkCls = "flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-info px-5 text-[15px] font-semibold text-info-foreground transition hover:brightness-110";

  return (
    <PaymentShell>
      <StepLine label={t("stepConfirm")} />
      <h1 className="sr-only">{t("stepConfirm")}</h1>

      <div className="mt-5 space-y-4">
        <CountdownCard remainingMs={s.remainingMs} deadline={deadline} />

        <section className="rounded-xl border border-border bg-background shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{t("method")}</p>
              <p className="mt-0.5 truncate font-semibold text-foreground">{channelName(channel)}</p>
            </div>
            <ChannelLogos channel={channel} className="shrink-0" />
          </div>

          <dl className="space-y-3 px-5 py-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("statusLabel")}</dt>
              <dd aria-live="polite"><StatusBadge status={status} /></dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("orderCode")}</dt>
              <dd className="font-mono font-semibold text-foreground">#{order.id}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("totalTicket")}</dt>
              <dd className="font-mono text-base font-bold text-foreground">{formatIDR(orderGrandTotal(order))}</dd>
            </div>
          </dl>

          <div className="border-t border-border">
            <button
              type="button"
              aria-expanded={open}
              aria-controls="pay-order-details"
              onClick={() => setOpen((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-sm font-semibold text-info"
            >
              {t("orderDetails")}
              <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
            </button>
            <div id="pay-order-details" className={cn("grid transition-[grid-template-rows] duration-200", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="overflow-hidden" inert={!open}>
                <div className="px-5 pb-5">
                  <PriceBreakdown order={order} />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border px-5 py-5">
            {s.createError ? (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
                <p className="font-semibold text-destructive">{t("createFailed")}</p>
                <p className="mt-0.5 text-foreground/80">{errorMessage(s.createError)}</p>
                <button type="button" onClick={s.retryCreate} className="mt-2 text-sm font-semibold text-info hover:underline">
                  {t("retry")}
                </button>
              </div>
            ) : !details ? (
              <button type="button" disabled className={cn(linkCls, "opacity-70")}>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("preparing")}
              </button>
            ) : details.kind === "core" ? (
              <Link href={`/orders/${order.id}/pay/instructions`} className={linkCls}>
                {t("paymentLink")}
              </Link>
            ) : (
              <>
                {/* kartu / kanal Snap: halaman bayar Midtrans asli, kembali ke sini lewat callbacks.finish */}
                <a href={details.redirect_url} className={linkCls}>
                  {t("paymentLink")}
                  <ExternalLink className="h-4 w-4" />
                </a>
                <p className="text-center text-xs text-muted-foreground">{t("midtransPage")}</p>
              </>
            )}

            <button
              type="button"
              onClick={s.checkStatus}
              disabled={s.checking || !details}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-info bg-background px-5 text-[15px] font-semibold text-info transition hover:bg-info-subtle disabled:cursor-not-allowed disabled:opacity-60"
            >
              {s.checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {s.checking ? t("checking") : t("checkStatus")}
            </button>
            <p aria-live="polite" className="text-center text-xs text-muted-foreground">
              {s.checkError ? <span className="text-destructive">{errorMessage(s.checkError)}</span> : s.stillPending ? t("stillPending") : t("autoCheck")}
            </p>
          </div>
        </section>
      </div>

      {s.expired && <ExpiredModal href={s.reselectHref} />}
    </PaymentShell>
  );
}
