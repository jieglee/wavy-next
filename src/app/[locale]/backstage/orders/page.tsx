"use client";

import { useTranslations } from "next-intl";
import { AdminPageHeader } from "@/components/admin/admin-ui";
import { ExportButtons } from "@/components/backstage/export-buttons";
import { OrdersBrowser } from "@/components/backstage/orders-browser";
import { OrganizerFilter, useOrganizerFilter } from "@/components/backstage/organizer-filter";

/** Pesanan: semua order lintas event dalam scope (EO: event miliknya; admin: semua / satu EO), verifikasi & refund. */
export default function BackstageOrdersPage() {
  const t = useTranslations("Backstage.ordersPage");
  const { organizerId } = useOrganizerFilter();
  return (
    <>
      <AdminPageHeader
        title={t("title")}
        description={t("subtitle")}
        actions={
          <>
            <OrganizerFilter />
            <ExportButtons organizerId={organizerId} />
          </>
        }
      />
      <OrdersBrowser organizerId={organizerId} defaultFilter="all" />
    </>
  );
}
