"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { bsGet } from "@/lib/backstage-session";
import type { StudioEvent } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { AdminPageHeader, inputCls, labelCls } from "@/components/admin/admin-ui";
import { ExportButtons } from "@/components/backstage/export-buttons";
import { OrdersBrowser } from "@/components/backstage/orders-browser";
import { OrganizerFilter, organizerQuery, useOrganizerFilter } from "@/components/backstage/organizer-filter";

/**
 * Rekap data: unduh order (semua event dalam scope atau satu event) CSV/XLSX + daftar order lintas event
 * dengan verifikasi manual. EO: event miliknya; admin: semua atau satu EO.
 */
export default function ReportsPage() {
  const t = useTranslations("Backstage.reports");
  const ready = useBackstageSession().ready;
  const { organizerId } = useOrganizerFilter();
  const [eventId, setEventId] = useState<number | undefined>(undefined);
  const path = `/backstage/events${organizerQuery(organizerId)}`;
  const events = useApiResource(ready ? `${path}#reports` : null, () => bsGet<StudioEvent[]>(path));

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} actions={<OrganizerFilter />} />
      <section className="mb-6 rounded-xl border border-border bg-background p-4 sm:p-6">
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("exportTitle")}</h2>
        <p className="mb-4 text-sm text-muted-foreground">{t("exportHint")}</p>
        <div className="flex flex-col gap-3 md:flex-row md:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="rep-event" className={labelCls}>
              {t("event")}
            </label>
            <select
              id="rep-event"
              className={inputCls}
              value={eventId ?? ""}
              onChange={(e) => setEventId(e.target.value ? Number(e.target.value) : undefined)}
              disabled={events.loading}
            >
              <option value="">{events.error !== undefined ? t("eventsFailed") : t("allEvents")}</option>
              {events.data?.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </div>
          <ExportButtons eventId={eventId} organizerId={organizerId} />
        </div>
      </section>
      <h2 className="mb-3 font-display text-lg font-bold tracking-tight text-foreground">{t("ordersTitle")}</h2>
      <OrdersBrowser eventId={eventId} organizerId={organizerId} defaultFilter="pending_payment" />
    </>
  );
}
