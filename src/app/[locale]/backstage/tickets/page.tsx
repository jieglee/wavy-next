"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, Ticket } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { formatIDR } from "@/lib/price";
import { bsGet } from "@/lib/backstage-session";
import type { DashboardCategory, SalesDashboard } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { AdminPageHeader, QuotaBar, btn } from "@/components/admin/admin-ui";
import { OrganizerFilter, organizerQuery, useOrganizerFilter } from "@/components/backstage/organizer-filter";

/** Tiket: kuota, terjual, dan pendapatan per kategori tiket, dikelompokkan per event (data GET /backstage/dashboard). */
export default function BackstageTicketsPage() {
  const t = useTranslations("Backstage.ticketsPage");
  const ready = useBackstageSession().ready;
  const { organizerId } = useOrganizerFilter();
  const q = organizerQuery(organizerId);
  const sales = useApiResource(ready ? `bs-dashboard${q}#tickets` : null, () => bsGet<SalesDashboard>(`/backstage/dashboard${q}`));
  useBackstageUnauthorized(sales.error);

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} actions={<OrganizerFilter />} />
      <AsyncContent
        resource={sales}
        isEmpty={(d) => !d.per_category?.length}
        empty={
          <EmptyState
            icon={<Ticket className="h-8 w-8" />}
            title={t("empty")}
            description={t("emptyText")}
            action={
              <Link href="/backstage/events" className={btn.primary}>
                {t("toEvents")}
              </Link>
            }
          />
        }
      >
        {(d) => {
          const byEvent = new Map<number, DashboardCategory[]>();
          for (const c of d.per_category ?? []) byEvent.set(c.event_id, [...(byEvent.get(c.event_id) ?? []), c]);
          return (
            <div className="grid gap-4">
              {[...byEvent.entries()].map(([eventId, cats]) => (
                <section key={eventId} className="rounded-2xl border border-border bg-background p-4 shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="min-w-0 truncate font-display text-base font-bold text-foreground">{cats[0].event_title}</h2>
                    <Link href={`/backstage/events/${eventId}/tickets`} className={btn.ghost}>
                      {t("manage")}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </div>
                  <ul className="mt-3 divide-y divide-border">
                    {cats.map((c) => (
                      <li key={c.category_id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] sm:items-center sm:gap-4">
                        <p className="truncate text-sm font-semibold text-foreground">{c.name}</p>
                        <div>
                          <QuotaBar quota={c.quota} sold={c.sold} pending={c.pending} />
                          <p className="mt-1 font-mono text-xs text-muted-foreground">
                            {t("counts", { sold: c.sold, quota: c.quota, remaining: c.remaining })}
                          </p>
                        </div>
                        <p className="font-mono text-sm font-bold text-foreground sm:text-right">{formatIDR(Number(c.revenue))}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          );
        }}
      </AsyncContent>
    </>
  );
}
