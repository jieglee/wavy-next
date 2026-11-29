"use client";

import { useTranslations } from "next-intl";
import SalesBadge from "@/components/concerts/sales-badge";
import type { CategorySalesStatus } from "@/lib/backoffice";

/** Status penjualan kategori; "inactive" (toggle Aktif mati) hanya tampil di Backstage. */
export function CategoryStatusBadge({ status }: { status: CategorySalesStatus }) {
  const t = useTranslations("Backstage.tickets");
  if (status === "inactive")
    return <span className="shrink-0 rounded-md bg-muted px-3 py-1 text-[12px] font-medium text-muted-foreground">{t("inactive")}</span>;
  return <SalesBadge status={status} />;
}
