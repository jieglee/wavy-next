"use client";

import { useTranslations } from "next-intl";
import { ExportButtons } from "@/components/backstage/export-buttons";
import { OrdersBrowser } from "@/components/backstage/orders-browser";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

/** Penjualan > Daftar transaksi: order event ini, verifikasi manual/refund, dan export. */
export default function EventTransactionsPage() {
  const t = useTranslations("Backstage.sales");
  const { event, reload } = useWorkspaceEvent();
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("transactionsTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("transactionsHint")}</p>
        </div>
        <ExportButtons eventId={event.id} />
      </div>
      {/* setelah verifikasi/refund, kuota di header & kategori ikut dimuat ulang */}
      <OrdersBrowser eventId={event.id} defaultFilter="all" onChanged={reload} />
    </section>
  );
}
