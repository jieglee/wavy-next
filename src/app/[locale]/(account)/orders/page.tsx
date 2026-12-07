"use client";

import { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { apiGet, getAuthToken } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuthToken } from "@/hooks/use-auth-session";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { OrderHistoryList } from "@/components/orders/order-history-list";
import { AccountPageHeader } from "@/components/account/page-header";
import type { Order, OrderStatus } from "@/types/type";

// Pesanan (shell dasbor §2.6): semua pemesanan tiket beserta statusnya (beda dengan Tiket Saya = e-tiket yang sudah lunas).
const FILTERS: { key: "all" | "pending" | "paid" | "closed"; statuses?: OrderStatus[] }[] = [
  { key: "all" },
  { key: "pending", statuses: ["pending_payment"] },
  { key: "paid", statuses: ["paid"] },
  { key: "closed", statuses: ["expired", "cancelled", "rejected", "refunded"] },
];

export default function ReservationsPage() {
  const router = useRouter();
  const t = useTranslations("Orders");
  const authed = !!useAuthToken();
  const orders = useApiResource(authed ? "orders-history" : null, () => apiGet<Order[]>("/orders/history"));
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");

  useEffect(() => {
    if (!getAuthToken()) router.push("/auth/login");
  }, [router]);

  const browse = (
    <Link href="/concerts" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:brightness-110">
      {t("browse")}
    </Link>
  );

  return (
    <div>
      <AccountPageHeader title={t("title")} subtitle={t("subtitle")} />
      <AsyncContent
        resource={orders}
        loadingRows={4}
        empty={
          <EmptyState icon={<CalendarCheck className="h-10 w-10" />} title={t("emptyTitle")} description={t("emptyDescription")} action={browse} />
        }
      >
        {(list) => {
          const active = FILTERS.find((f) => f.key === filter)!;
          const shown = active.statuses ? list.filter((o) => active.statuses!.includes(o.status)) : list;
          return (
            <div className="space-y-4">
              {/* segmented control gaya macOS; bisa digeser di layar sempit */}
              <div className="scrollbar-hide -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
              <div role="tablist" aria-label={t("filterLabel")} className="inline-flex gap-0.5 rounded-[10px] bg-muted p-0.5">
                {FILTERS.map((f) => {
                  const count = f.statuses ? list.filter((o) => f.statuses!.includes(o.status)).length : list.length;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      role="tab"
                      aria-selected={filter === f.key}
                      onClick={() => setFilter(f.key)}
                      className={cn(
                        "flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors",
                        filter === f.key
                          ? "bg-background text-foreground shadow-sm shadow-foreground/10"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t(`filter.${f.key}`)}
                      <span
                        className={cn(
                          "min-w-5 rounded-full px-1.5 text-center text-[11px] tabular-nums",
                          filter === f.key && f.key === "pending" && count > 0 ? "bg-primary text-primary-foreground" : "bg-foreground/[0.06]"
                        )}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
              </div>
              {shown.length === 0 ? (
                <EmptyState icon={<CalendarCheck className="h-10 w-10" />} title={t("filterEmpty")} />
              ) : (
                <OrderHistoryList orders={shown} />
              )}
            </div>
          );
        }}
      </AsyncContent>
    </div>
  );
}
