"use client";

import { useDeferredValue, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, CalendarPlus, MapPin, Search, Settings2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { bsGet } from "@/lib/backstage-session";
import { formatWib, type EventTab, type StudioEvent } from "@/lib/backoffice";
import type { SalesStatus } from "@/types/type";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { AdminPageHeader, btn, EventBadges, inputCls, QuotaBar } from "@/components/admin/admin-ui";
import { EventArtwork } from "@/components/concerts/event-poster";
import { OrganizerFilter, organizerQuery, useOrganizerFilter } from "@/components/backstage/organizer-filter";

const TABS: EventTab[] = ["upcoming", "ended", "draft"];
const SALES: (SalesStatus | "all")[] = ["all", "open", "upcoming", "sold_out", "closed"];

/** Daftar event (PLAN-v3 §5; DESIGN §4 Modular): tab, cari + filter, kartu banner/tanggal/lokasi, "Kelola event". */
export default function BackstageEventsPage() {
  const t = useTranslations("Backstage.events");
  const locale = useLocale();
  const { ready, isAdmin } = useBackstageSession();
  const { organizerId } = useOrganizerFilter();
  const [tab, setTab] = useState<EventTab>("upcoming");
  const [query, setQuery] = useState("");
  const [sales, setSales] = useState<(typeof SALES)[number]>("all");
  const q = useDeferredValue(query.trim());
  const path = `/backstage/events?tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ""}${organizerQuery(organizerId, "&")}`;
  const events = useApiResource(ready ? path : null, () => bsGet<StudioEvent[]>(path));
  useBackstageUnauthorized(events.error);
  const visible = (list: StudioEvent[]) => (sales === "all" || tab === "draft" ? list : list.filter((e) => e.sales_status === sales));

  const newBtn = (
    <Link href="/backstage/events/new" className={btn.primary}>
      <CalendarPlus className="h-4 w-4" />
      {t("new")}
    </Link>
  );

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} actions={newBtn} />

      <div className="mb-4 space-y-3">
        <div role="tablist" aria-label={t("tabsLabel")} className="flex gap-1 border-b border-border">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition-colors",
                tab === k ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`tab.${k}`)}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">{t("search")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              className={cn(inputCls, "pl-9")}
              placeholder={t("searchPlaceholder")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {tab !== "draft" && (
            <label>
              <span className="sr-only">{t("salesFilter")}</span>
              <select className={cn(inputCls, "sm:w-44")} value={sales} onChange={(e) => setSales(e.target.value as typeof sales)}>
                {SALES.map((s) => (
                  <option key={s} value={s}>
                    {t(`sales.${s}`)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <OrganizerFilter />
        </div>
      </div>

      <AsyncContent
        resource={events}
        isEmpty={(list) => visible(list).length === 0}
        empty={
          <EmptyState
            title={q || sales !== "all" ? t("noMatch") : t(`empty.${tab}`)}
            description={q || sales !== "all" ? t("noMatchText") : t("emptyText")}
            action={tab === "draft" || !q ? newBtn : undefined}
          />
        }
      >
        {(list) => (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible(list).map((ev) => (
              <li key={ev.id} className="flex flex-col overflow-hidden rounded-xl border border-border bg-background">
                <div className="relative aspect-16/7 bg-stage">
                  <EventArtwork poster={ev.poster_url} banner={ev.banner_url} title={ev.title} alt="" ratio={16 / 7} />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <EventBadges status={ev.status} salesStatus={ev.sales_status} />
                  <div className="min-w-0">
                    <h2 className="line-clamp-2 font-display text-base font-bold text-foreground">{ev.title}</h2>
                    <p className="mt-1 flex items-center gap-1 font-mono text-xs text-muted-foreground">
                      <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                      {formatWib(ev.date, locale)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{ev.venue || "—"}</span>
                    </p>
                    {isAdmin && ev.organizer_name && (
                      <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{ev.organizer_name}</p>
                    )}
                  </div>
                  {ev.total_quota !== undefined && ev.total_quota > 0 && (
                    <QuotaBar quota={ev.total_quota} sold={ev.total_sold ?? 0} pending={ev.total_pending ?? 0} />
                  )}
                  <Link href={`/backstage/events/${ev.id}`} className={cn(btn.dark, "mt-auto")}>
                    <Settings2 className="h-4 w-4" />
                    {t("manage")}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AsyncContent>
    </>
  );
}
