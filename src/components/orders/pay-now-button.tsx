"use client";

import { CreditCard } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * "Bayar sekarang" di detail pesanan: buka halaman Konfirmasi Pembayaran (/orders/:id/pay), tempat transaksi Midtrans
 * dibuat sekali lalu dipakai ulang (QR / VA / GoPay di Wavy, kartu di halaman Midtrans) dan statusnya dicek ke backend.
 */
export function PayNowButton({ orderId }: { orderId: number }) {
  const t = useTranslations("OrderDetail.pay");
  return (
    <Link
      href={`/orders/${orderId}/pay`}
      className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-sm font-bold text-primary-foreground transition hover:brightness-110"
    >
      <CreditCard className="h-4 w-4" />
      {t("cta")}
    </Link>
  );
}
