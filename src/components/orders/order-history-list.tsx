"use client";

import { ChevronRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { formatIDR } from "@/lib/price";
import { orderGrandTotal } from "@/lib/payment-config";
import type { Order } from "@/types/type";
import { glassSurface } from "@/components/account/account-ui";
import { cn } from "@/lib/utils";

/**
 * Riwayat order (DESIGN §4 Baseline, kartu dasbor akun §2.6): baris rapat, tanggal & kode mono rata kiri,
 * status & total rata kanan. Di bawah md tiap baris jadi card.
 */
export function OrderHistoryList({ orders }: { orders: Order[] }) {
  const t = useTranslations("Orders");
  const format = useFormatter();

  return (
    <ul className="space-y-3 md:space-y-0 md:divide-y md:divide-glass-border md:overflow-hidden md:rounded-[18px] md:border md:border-glass-edge md:bg-glass md:shadow-lg md:shadow-foreground/[0.04] md:backdrop-blur-2xl md:backdrop-saturate-150">
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            href={`/orders/${o.id}`}
            className={cn(
              glassSurface,
              "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-[16px] p-4 transition-colors hover:bg-foreground/[0.03] md:grid-cols-[180px_minmax(0,1fr)_auto_auto] md:rounded-none md:border-0 md:bg-transparent md:px-5 md:py-4 md:shadow-none md:backdrop-blur-none"
            )}
          >
            <div className="min-w-0">
              <p className="font-mono text-sm font-bold text-foreground">{t("code", { id: o.id })}</p>
              <p className="font-mono text-xs text-muted-foreground">
                {format.dateTime(new Date(o.created_at), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })}
              </p>
            </div>
            <div className="col-start-2 row-start-1 justify-self-end md:hidden">
              <OrderStatusBadge status={o.status} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{o.event_title || t("eventUnavailable")}</p>
              <p className="truncate text-xs text-muted-foreground">
                {o.category_name && <>{o.category_name} · </>}
                <span className="font-mono">{t("quantity", { count: o.quantity })}</span>
              </p>
            </div>
            <div className="hidden justify-self-end md:block">
              <OrderStatusBadge status={o.status} />
            </div>
            <div className="flex items-center justify-end gap-1">
              <span className="font-mono text-sm font-bold text-foreground">{formatIDR(orderGrandTotal(o))}</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
