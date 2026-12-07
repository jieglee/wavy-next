"use client";

import { use, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { getAuthToken } from "@/lib/api";
import { usePaymentConfig } from "@/lib/payment-config";
import { PaymentInstructions } from "@/components/payment/payment-instructions";
import { PaymentLoading } from "@/components/payment/payment-parts";

/** Instruksi Pembayaran (QRIS / BCA VA / GoPay dari Midtrans). Mode simulasi tidak punya instruksi asli -> halaman bayar. */
export default function PaymentInstructionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const config = usePaymentConfig();
  const mode = config.data?.mode;
  useEffect(() => {
    if (!getAuthToken()) router.push("/auth/login");
    else if (mode === "simulation") router.replace(`/orders/${id}/pay`);
  }, [mode, id, router]);
  if (mode === "midtrans") return <PaymentInstructions id={id} />;
  return <PaymentLoading error={config.loading ? null : config.error} onRetry={config.reload} />;
}
