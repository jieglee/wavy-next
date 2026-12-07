"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { useNow } from "@/hooks/use-now";
import type { ConcertDetail, Order, OrderStatus } from "@/types/type";

/**
 * Instruksi transaksi Midtrans terakhir (orders.payment_details, backend migration 017).
 * Semua isi berasal dari respons Midtrans; klien tidak membuat QR / nomor VA / link sendiri.
 */
export type PaymentDetails =
  | {
      kind: "core";
      channel: "qris" | "bca_va" | "gopay";
      ref: string;
      transaction_id: string | null;
      transaction_status: string | null;
      expiry_time: string | null;
      qr_string: string | null;
      qr_url: string | null;
      deeplink_url: string | null;
      va_number: string | null;
      bank: string | null;
    }
  | { kind: "snap"; channel: string | null; ref: string; token: string; redirect_url: string };

type PaymentState = { status: OrderStatus; expires_at: string | null; details: PaymentDetails | null };

const POLL_MS = 5000;

/**
 * Satu sesi bayar untuk halaman Konfirmasi Pembayaran & Instruksi Pembayaran.
 *  - transaksi dibuat sekali (POST /orders/:id/pay, idempoten di server) bila order pending belum punya transaksi
 *  - status selalu dari backend: GET /orders/:id/payment-status menanyakan Midtrans lalu menerapkan logika webhook yang sama
 *  - polling tiap 5 detik selama pending (berhenti saat tab tersembunyi / status final)
 *  - hitung mundur dari orders.expires_at; saat 0 status dicek ke server dulu, jadi pembayaran yang sudah masuk
 *    tidak pernah tampil sebagai kedaluwarsa (modal hanya untuk status "expired" dari server)
 */
export function usePaymentSession(id: string) {
  const orderRes = useApiResource(`order-${id}`, () => apiGet<Order>(`/orders/${id}`));
  const paymentRes = useApiResource(`payment-${id}`, () => apiGet<PaymentState>(`/orders/${id}/payment`));
  const order = orderRes.data;
  const reloadPayment = paymentRes.reload;

  const [created, setCreated] = useState<PaymentDetails | null>(null);
  const [createError, setCreateError] = useState<unknown>(null);
  const [liveStatus, setLiveStatus] = useState<OrderStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<unknown>(null);
  const [stillPending, setStillPending] = useState(false);
  const creating = useRef(false);

  const status: OrderStatus | undefined = liveStatus ?? paymentRes.data?.status ?? order?.status;
  const details = paymentRes.data?.details ?? created;
  const pending = status === "pending_payment";

  // transaksi belum ada (baru dari checkout / percobaan sebelumnya gagal dibuat): buat sekali
  const needsTransaction = !!paymentRes.data && pending && !details && !createError;
  useEffect(() => {
    if (!needsTransaction || creating.current) return;
    creating.current = true;
    apiPost<{ details: PaymentDetails }>(`/orders/${id}/pay`)
      .then(
        (r) => setCreated(r.details),
        (err: unknown) => {
          setCreateError(err);
          // order keburu kedaluwarsa / tidak pending lagi: ambil status terbaru
          if (err instanceof ApiError && (err.code === "ORDER_EXPIRED" || err.code === "ORDER_NOT_PENDING")) reloadPayment();
        }
      )
      .finally(() => {
        creating.current = false;
      });
  }, [needsTransaction, id, reloadPayment]);

  const refreshStatus = useCallback(async (): Promise<OrderStatus | null> => {
    try {
      const r = await apiGet<{ status: OrderStatus }>(`/orders/${id}/payment-status`);
      setLiveStatus(r.status);
      return r.status;
    } catch (err) {
      setCheckError(err);
      return null;
    }
  }, [id]);

  const checkStatus = useCallback(async () => {
    setChecking(true);
    setCheckError(null);
    setStillPending(false);
    const s = await refreshStatus();
    if (s === "pending_payment") setStillPending(true);
    setChecking(false);
  }, [refreshStatus]);

  // polling selama menunggu pembayaran (hanya setelah transaksi ada di Midtrans)
  const polling = pending && !!details;
  useEffect(() => {
    if (!polling) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshStatus();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [polling, refreshStatus]);

  // hitung mundur = batas order di server; saat habis, server yang memutuskan (lunas / kedaluwarsa)
  const expiresAt = paymentRes.data?.expires_at ?? order?.expires_at ?? null;
  const expiresMs = expiresAt ? Date.parse(expiresAt) : NaN;
  const now = useNow(1000, pending && Number.isFinite(expiresMs));
  const remainingMs = pending && Number.isFinite(expiresMs) ? Math.max(0, expiresMs - now) : 0;
  const timeIsUp = pending && Number.isFinite(expiresMs) && remainingMs <= 0;
  const expiryChecked = useRef(false);
  useEffect(() => {
    if (!timeIsUp || expiryChecked.current) return;
    expiryChecked.current = true;
    void refreshStatus();
  }, [timeIsUp, refreshStatus]);

  // tujuan "Kembali ke Pemilihan Tiket": event berdenah -> peta venue, selain itu Pilih Tiket
  const expired = status === "expired";
  const eventId = order?.event_id;
  const concertRes = useApiResource(expired && eventId ? `concert-${eventId}` : null, () => apiGet<ConcertDetail>(`/concerts/${eventId}`));
  const reselectHref = eventId
    ? concertRes.data
      ? concertRes.data.venue_template
        ? `/concerts/${eventId}/venue`
        : `/concerts/${eventId}/checkout`
      : `/concerts/${eventId}`
    : "/concerts";

  return {
    order,
    loading: orderRes.loading || paymentRes.loading,
    loadError: orderRes.error ?? paymentRes.error,
    reload: () => {
      orderRes.reload();
      paymentRes.reload();
    },
    status,
    details,
    creatingTransaction: needsTransaction,
    createError,
    retryCreate: () => setCreateError(null),
    remainingMs,
    expiresAt,
    checking,
    checkError,
    stillPending,
    checkStatus,
    expired,
    reselectHref,
  };
}

/** Logo kanal pembayaran (aset footer yang sudah ada). Kartu = Visa + Mastercard (satu kanal Midtrans). */
export const CHANNEL_LOGOS: Record<string, { src: string; alt: string }[]> = {
  qris: [{ src: "/images/footer/Logo_QRIS.svg.webp", alt: "QRIS" }],
  bca_va: [{ src: "/images/footer/Bank_Central_Asia.svg.webp", alt: "BCA" }],
  gopay: [{ src: "/images/footer/Gopay_logo.svg.webp", alt: "GoPay" }],
  credit_card: [
    { src: "/images/footer/Visa_Inc._logo_(2021–present).svg.webp", alt: "Visa" },
    { src: "/images/footer/Mastercard-logo.svg.webp", alt: "Mastercard" },
  ],
};

/** "01:02:03" -> jam, menit, detik untuk kotak hitung mundur */
export function splitCountdown(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return { hours: pad(Math.floor(total / 3600)), minutes: pad(Math.floor((total % 3600) / 60)), seconds: pad(total % 60) };
}
