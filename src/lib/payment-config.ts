"use client";

import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";

// Mode pembayaran aktif ditentukan backend (env PAYMENT_MODE), bukan env frontend:
//   simulation — halaman bayar demo Wavy (/orders/:id/pay) + POST /payments/:orderId/simulate
//   midtrans   — Snap (butuh juga NEXT_PUBLIC_MIDTRANS_CLIENT_KEY, lihat lib/midtrans.ts)
export type PaymentMode = "midtrans" | "simulation";
export type PaymentConfig = { mode: PaymentMode; order_expiry_minutes: number };

let cached: Promise<PaymentConfig> | null = null;

export function fetchPaymentConfig(): Promise<PaymentConfig> {
  // satu request per sesi tab; gagal = boleh dicoba lagi
  cached ??= apiGet<PaymentConfig>("/payments/config").catch((err: unknown) => {
    cached = null;
    throw err;
  });
  return cached;
}

export function usePaymentConfig() {
  return useApiResource("payment-config", fetchPaymentConfig);
}

// Metode di halaman bayar simulasi (tampilan saja), sama dengan SIMULATED_METHODS backend.
export const VA_BANKS = ["va_bca", "va_bni", "va_bri", "va_mandiri"] as const;
export const EWALLETS = ["gopay", "ovo", "dana", "shopeepay"] as const;
export type SimulatedMethod = (typeof VA_BANKS)[number] | "qris" | (typeof EWALLETS)[number];
/** Semua metode yang didukung, urutan sama dengan SIMULATED_METHODS backend (src/utils/payment-mode.ts). */
export const SUPPORTED_METHODS: readonly SimulatedMethod[] = [...VA_BANKS, "qris", ...EWALLETS];

const VA_PREFIX: Record<(typeof VA_BANKS)[number], string> = {
  va_bca: "39088",
  va_bni: "98808",
  va_bri: "26215",
  va_mandiri: "88908",
};

/** Nomor VA dummy 16 digit, tetap untuk order yang sama (bukan nomor sungguhan). */
export function dummyVaNumber(method: (typeof VA_BANKS)[number], orderId: number): string {
  return `${VA_PREFIX[method]}${String(orderId).padStart(11, "0")}`.slice(0, 16);
}
