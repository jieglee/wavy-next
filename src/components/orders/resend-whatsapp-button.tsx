"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Loader2, MessageCircle } from "lucide-react";
import { apiPost } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/utils";

export type WhatsAppLog = { id: number; template: string; status: "sent" | "failed"; error: string; created_at: string };

/**
 * "Kirim ulang ke WhatsApp" untuk order lunas (POST /orders/:id/whatsapp/resend, rate limit di backend).
 * Hasil (terkirim / gagal) tampil di bawah tombol; tidak ada toast sukses bila gateway gagal.
 */
export function ResendWhatsAppButton({ orderId, last, className }: { orderId: number; last?: WhatsAppLog | null; className?: string }) {
  const t = useTranslations("OrderDetail.whatsapp");
  const format = useFormatter();
  const errorMessage = useErrorMessage();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<WhatsAppLog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = result ?? last ?? null;

  async function resend() {
    setBusy(true);
    setError(null);
    try {
      setResult(await apiPost<WhatsAppLog>(`/orders/${orderId}/whatsapp/resend`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const when = shown ? format.dateTime(new Date(shown.created_at), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "";

  return (
    <div className={cn("space-y-1.5", className)}>
      <button
        type="button"
        onClick={resend}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background py-3 text-sm font-semibold text-foreground transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4 text-success" />}
        {busy ? t("sending") : t("resend")}
      </button>
      {error ? (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {error}
        </p>
      ) : shown ? (
        <p role="status" className={cn("text-xs", shown.status === "sent" ? "text-muted-foreground" : "font-semibold text-destructive")}>
          {shown.status === "sent" ? t("sentAt", { when }) : t("failedAt", { when })}
        </p>
      ) : null}
    </div>
  );
}
