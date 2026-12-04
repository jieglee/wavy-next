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
import type { Order, OrderStatus } from "@/types/type";

// Reservasi saya: semua pemesanan tiket beserta statusnya (beda dengan Tiket Saya = e-tiket yang sudah lunas).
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
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 sm:mb-8">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>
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
              <div role="tablist" aria-label={t("filterLabel")} className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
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
                        "flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition-colors",
                        filter === f.key
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {t(`filter.${f.key}`)}
                      <span className="font-mono text-[10px] opacity-70">{count}</span>
                    </button>
                  );
                })}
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
