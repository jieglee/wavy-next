"use client";

import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";

// Mode pembayaran aktif ditentukan backend (env PAYMENT_MODE), bukan env frontend:
//   simulation — halaman bayar demo Wavy (/orders/:id/pay) + POST /payments/:orderId/simulate
//   midtrans   — Snap (butuh juga NEXT_PUBLIC_MIDTRANS_CLIENT_KEY, lihat lib/midtrans.ts)
export type PaymentMode = "midtrans" | "simulation";
export const PROTECTION_PACKAGES = ["pasti", "aman", "tenang"] as const;
export type ProtectionPackage = (typeof PROTECTION_PACKAGES)[number];
export const isProtectionPackage = (v: unknown): v is ProtectionPackage =>
  typeof v === "string" && (PROTECTION_PACKAGES as readonly string[]).includes(v);
export type FeeConfig = {
  platform_fee_percent: number;
  protection_fee_per_ticket: number;
  /** paket proteksi + harga per tiket (backend migration 018); backend lama tanpa field ini = hanya paket Pasti */
  protection_packages?: { id: ProtectionPackage; price_per_ticket: number }[];
};

/** Paket proteksi yang bisa dipilih beserta harga per tiket dari backend; kosong = proteksi mati. */
export function protectionPackages(fees: FeeConfig | undefined): { id: ProtectionPackage; price: number }[] {
  if (!fees) return [];
  if (fees.protection_packages) return fees.protection_packages.filter((p) => isProtectionPackage(p.id) && p.price_per_ticket > 0).map((p) => ({ id: p.id, price: p.price_per_ticket }));
  // backend tanpa protection_packages (migration 018 belum ada): tampilkan tiga paket dengan harga yang sama dengan
  // backend baru (utils/order-fees.ts). Catatan: backend lama menagih semua paket dengan harga Paket Pasti.
  const pasti = fees.protection_fee_per_ticket;
  return pasti > 0 ? [{ id: "pasti", price: pasti }, { id: "aman", price: 10_000 }, { id: "tenang", price: 20_000 }] : [];
}
export type PaymentConfig = {
  mode: PaymentMode;
  order_expiry_minutes: number;
  /** biaya pembeli (backend utils/order-fees.ts); tidak ada di backend lama = tanpa biaya */
  fees?: FeeConfig;
  /** kanal Snap yang bisa dipilih (backend PAYMENT_CHANNELS) */
  payment_channels?: string[];
};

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

// ===== Kanal pembayaran di checkout (Detail Pesanan) =====
// Id = kunci PAYMENT_CHANNELS backend (src/utils/payment-mode.ts) = kanal Midtrans Snap yang aktif di akun Wavy.
// Mode midtrans: disimpan di order (payment_channel) lalu dikirim ke Snap sebagai enabled_payments.
// Mode simulasi: hanya kanal yang punya padanan metode simulasi yang ditampilkan.
export const PAYMENT_CHANNEL_GROUPS = [
  { key: "card", channels: ["credit_card"] },
  { key: "va", channels: ["bca_va", "echannel", "bni_va", "bri_va", "permata_va", "cimb_va", "bsi_va"] },
  { key: "wallet", channels: ["gopay", "shopeepay", "ovo", "dana"] },
  { key: "paylater", channels: ["akulaku", "kredivo"] },
  { key: "qr", channels: ["qris"] },
] as const;
export type PaymentChannel = (typeof PAYMENT_CHANNEL_GROUPS)[number]["channels"][number];
export type PaymentChannelGroup = (typeof PAYMENT_CHANNEL_GROUPS)[number]["key"];
export const ALL_PAYMENT_CHANNELS: readonly PaymentChannel[] = PAYMENT_CHANNEL_GROUPS.flatMap((g) => g.channels);

/** padanan kanal -> metode halaman bayar simulasi (SIMULATED_METHODS backend) */
export const CHANNEL_TO_SIMULATED: Partial<Record<PaymentChannel, SimulatedMethod>> = {
  bca_va: "va_bca",
  bni_va: "va_bni",
  bri_va: "va_bri",
  echannel: "va_mandiri",
  gopay: "gopay",
  shopeepay: "shopeepay",
  ovo: "ovo",
  dana: "dana",
  qris: "qris",
};

/** Kanal yang bisa dipilih untuk mode aktif. */
export function availableChannels(cfg: PaymentConfig | null | undefined): readonly PaymentChannel[] {
  if (!cfg) return [];
  if (cfg.mode === "simulation") return ALL_PAYMENT_CHANNELS.filter((c) => CHANNEL_TO_SIMULATED[c]);
  const fromApi = new Set(cfg.payment_channels ?? []);
  return ALL_PAYMENT_CHANNELS.filter((c) => fromApi.has(c));
}

/**
 * Pilihan di Detail Pesanan (gaya Loket): satu kartu radio per opsi. Visa & Mastercard tidak punya kanal Midtrans
 * terpisah — keduanya membuka form kartu Snap yang sama (credit_card), jadi dua opsi tampilan, satu kanal.
 * Opsi hanya muncul bila kanalnya tersedia di mode aktif (availableChannels).
 */
export const CHECKOUT_PAY_OPTIONS = [
  { key: "qris", channel: "qris" },
  { key: "bca", channel: "bca_va" },
  { key: "gopay", channel: "gopay" },
  { key: "visa", channel: "credit_card" },
  { key: "mastercard", channel: "credit_card" },
] as const satisfies readonly { key: string; channel: PaymentChannel }[];
export type CheckoutPayOption = (typeof CHECKOUT_PAY_OPTIONS)[number]["key"];
/** Kanal yang ditawarkan di checkout = kanal milik CHECKOUT_PAY_OPTIONS. */
export const CHECKOUT_CHANNELS: ReadonlySet<PaymentChannel> = new Set(CHECKOUT_PAY_OPTIONS.map((o) => o.channel));

export const isPaymentChannel = (v: unknown): v is PaymentChannel =>
  typeof v === "string" && (ALL_PAYMENT_CHANNELS as readonly string[]).includes(v);

/** Pratinjau biaya — rumus sama dengan orderFees() backend (nominal final dihitung server saat POST /orders). */
export function previewFees(subtotal: number, quantity: number, protection: ProtectionPackage | null, fees: FeeConfig | undefined) {
  const platformFee = fees ? Math.round((subtotal * fees.platform_fee_percent) / 100) : 0;
  const price = protection ? protectionPackages(fees).find((p) => p.id === protection)?.price ?? 0 : 0;
  const protectionFee = price * quantity;
  return { platformFee, protectionFee, grandTotal: Math.round(subtotal) + platformFee + protectionFee };
}

/** Yang ditagih ke customer untuk order tersimpan (order lama tanpa kolom biaya = total_price). */
export function orderGrandTotal(o: { total_price: string | number; grand_total?: string | number; platform_fee?: string | number; protection_fee?: string | number }) {
  if (o.grand_total !== undefined && o.grand_total !== null) return Number(o.grand_total);
  return Number(o.total_price) + Number(o.platform_fee ?? 0) + Number(o.protection_fee ?? 0);
}
