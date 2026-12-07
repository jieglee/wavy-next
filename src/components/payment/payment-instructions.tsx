"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { QRCodeCanvas } from "qrcode.react";
import { Check, ChevronLeft, Copy, Download, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useErrorMessage } from "@/lib/error-message";
import { usePaymentSession, type PaymentDetails } from "@/lib/payment-session";
import { cn } from "@/lib/utils";
import { ChannelLogos, ExpiredModal, OrderSummaryCard, PaymentLoading, PaymentShell, StatusBadge, StepLine } from "./payment-parts";

type CoreDetails = Extract<PaymentDetails, { kind: "core" }>;

/**
 * Instruksi Pembayaran: QR / nomor VA / deeplink asli dari respons Midtrans (Core API) + ringkasan pesanan.
 * Transaksi Snap (kartu) tidak punya instruksi di Wavy -> kembali ke Konfirmasi Pembayaran (Payment Link = halaman Midtrans).
 * Lunas / batal -> Konfirmasi Pembayaran (tampilan tiket / status akhir).
 */
export function PaymentInstructions({ id }: { id: string }) {
  const t = useTranslations("PaymentFlow");
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const s = usePaymentSession(id);

  const leave = !!s.status && !s.loading && (s.status !== "pending_payment" && s.status !== "expired"
    ? true
    : s.status === "pending_payment" && !s.creatingTransaction && !s.createError && s.details?.kind !== "core");
  useEffect(() => {
    if (leave) router.replace(`/orders/${id}/pay`);
  }, [leave, id, router]);

  if (!s.order || !s.status || leave || (s.status === "pending_payment" && s.details?.kind !== "core")) {
    return <PaymentLoading error={s.loading ? null : s.loadError ?? s.createError} onRetry={s.reload} />;
  }
  const { order, status } = s;
  const details = s.details?.kind === "core" ? s.details : null;

  const checkButton = (
    <button
      type="button"
      onClick={s.checkStatus}
      disabled={s.checking || status !== "pending_payment"}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-info bg-background px-5 text-sm font-semibold text-info transition hover:bg-info-subtle disabled:cursor-not-allowed disabled:opacity-60"
    >
      {s.checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
      {s.checking ? t("checking") : t("checkStatus")}
    </button>
  );
  const channel = details?.channel ?? "qris";
  const steps = t.raw(`${channel === "bca_va" ? "va" : channel}.steps`) as string[];

  return (
    <PaymentShell wide>
      <Link href={`/orders/${order.id}/pay`} className="-ml-1 inline-flex items-center gap-1 rounded px-1 py-1 text-sm font-semibold text-info hover:underline">
        <ChevronLeft className="h-4 w-4" />
        {t("backToConfirm")}
      </Link>
      <div className="mt-3">
        <StepLine label={t("stepInstructions")} />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,65fr)_minmax(0,35fr)] lg:gap-6">
        <div className="min-w-0 space-y-5">
          <section className="rounded-xl border border-border bg-background p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-display text-lg font-bold text-foreground sm:text-xl">
                {channel === "bca_va" ? t("va.title") : channel === "gopay" ? t("gopay.title") : t("qris.title")}
              </h1>
              <ChannelLogos channel={channel} className="shrink-0" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <StatusBadge status={status} />
              {details?.transaction_id && (
                <span className="break-all">
                  {t("transactionId")}: <span className="font-mono text-foreground">{details.transaction_id}</span>
                </span>
              )}
            </div>

            <div className="mt-5">
              {details && channel === "qris" && <QrisBlock details={details} orderId={order.id} />}
              {details && channel === "bca_va" && <VaBlock details={details} />}
              {details && channel === "gopay" && <GopayBlock details={details} orderId={order.id} />}
            </div>

            <div className="mt-5">{checkButton}</div>
            <p aria-live="polite" className="mt-2 text-center text-xs text-muted-foreground">
              {s.checkError ? <span className="text-destructive">{errorMessage(s.checkError)}</span> : s.stillPending ? t("stillPending") : t("autoCheck")}
            </p>
          </section>

          <section className="rounded-xl border border-border bg-background p-5 shadow-sm sm:p-6">
            <h2 className="font-display text-base font-bold text-foreground sm:text-lg">{t("howTo")}</h2>
            <ol className="mt-3 space-y-2.5">
              {steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-foreground/85">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-info-subtle font-mono text-xs font-bold text-info">{i + 1}</span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <OrderSummaryCard order={order} />
      </div>

      {s.expired && <ExpiredModal href={s.reselectHref} />}
    </PaymentShell>
  );
}

const QR_SIZE = 260;

/** QRIS: payload qr_string dari Midtrans dirender apa adanya (nominal ada di payload); cadangan: gambar generate-qr-code Midtrans. */
function QrisBlock({ details, orderId }: { details: CoreDetails; orderId: number }) {
  const t = useTranslations("PaymentFlow.qris");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const filename = `wavy-qris-pesanan-${orderId}.png`;

  function download() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = filename;
    a.click();
  }

  return (
    <div className="flex flex-col items-center">
      <div className="rounded-xl border border-border bg-background p-3">
        {details.qr_string ? (
          <QRCodeCanvas
            ref={canvasRef}
            value={details.qr_string}
            size={QR_SIZE}
            marginSize={2}
            level="M"
            role="img"
            aria-label={t("alt", { id: orderId })}
            className="h-auto w-[min(260px,70vw)]"
          />
        ) : details.qr_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- gambar QR dari Midtrans (domain luar, tanpa optimasi)
          <img src={details.qr_url} alt={t("alt", { id: orderId })} width={QR_SIZE} height={QR_SIZE} className="h-auto w-[min(260px,70vw)]" />
        ) : null}
      </div>
      {details.qr_string ? (
        <button type="button" onClick={download} className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-info px-5 text-sm font-semibold text-info-foreground hover:brightness-110 sm:w-auto sm:min-w-[240px]">
          <Download className="h-4 w-4" />
          {t("download")}
        </button>
      ) : details.qr_url ? (
        <a href={details.qr_url} download={filename} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-info px-5 text-sm font-semibold text-info-foreground hover:brightness-110 sm:w-auto sm:min-w-[240px]">
          <Download className="h-4 w-4" />
          {t("download")}
        </a>
      ) : null}
    </div>
  );
}

function VaBlock({ details }: { details: CoreDetails }) {
  const t = useTranslations("PaymentFlow.va");
  const [copied, setCopied] = useState(false);
  const va = details.va_number ?? "";
  async function copy() {
    try {
      await navigator.clipboard.writeText(va);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard ditolak: nomor tetap terlihat */
    }
  }
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{t("number")}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-input bg-surface px-4 py-3">
        <span className="min-w-0 break-all font-mono text-2xl font-bold tracking-wider text-foreground">{va}</span>
        <button type="button" onClick={copy} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface">
          {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? t("copied") : t("copy")}
        </button>
      </div>
    </div>
  );
}

function GopayBlock({ details, orderId }: { details: CoreDetails; orderId: number }) {
  const t = useTranslations("PaymentFlow.gopay");
  return (
    <div className="flex flex-col items-center">
      {details.deeplink_url && (
        <a href={details.deeplink_url} className={cn("inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-info px-5 text-sm font-semibold text-info-foreground hover:brightness-110 sm:w-auto sm:min-w-[260px]")}>
          {t("open")}
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
      {details.qr_url && (
        <>
          <p className="mt-4 text-center text-sm text-muted-foreground">{t("scan")}</p>
          <div className="mt-3 rounded-xl border border-border bg-background p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- gambar QR dari Midtrans (domain luar, tanpa optimasi) */}
            <img src={details.qr_url} alt={t("alt", { id: orderId })} width={QR_SIZE} height={QR_SIZE} className="h-auto w-[min(240px,65vw)]" />
          </div>
        </>
      )}
    </div>
  );
}
