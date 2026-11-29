"use client";

import { useDeferredValue, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Circle, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { bsGet } from "@/lib/backstage-session";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { inputCls } from "@/components/admin/admin-ui";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

type OwnerTicket = {
  id: number;
  code: string;
  is_scanned: boolean;
  scanned_at: string | null;
  scanned_device: string;
  order_id: number;
  category_name: string;
  owner_name: string | null;
  owner_email: string;
  scanned_by_name: string | null;
};

/** Pengunjung > Daftar pemilik tiket: kode tiket, pemilik, kategori, status check-in (DESIGN §4 Baseline). */
export default function EventOwnersPage() {
  const t = useTranslations("Backstage.visitors");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const { event } = useWorkspaceEvent();
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<"all" | "in" | "out">("all");
  const q = useDeferredValue(query.trim());
  const path = `/backstage/events/${event.id}/tickets${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  const tickets = useApiResource(ready ? path : null, () => bsGet<OwnerTicket[]>(path));
  const visible = (list: OwnerTicket[]) => list.filter((x) => only === "all" || (only === "in" ? x.is_scanned : !x.is_scanned));

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("ownersTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("ownersHint")}</p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t("search")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" className={cn(inputCls, "pl-9")} placeholder={t("searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">{t("filter")}</span>
          <select className={cn(inputCls, "sm:w-48")} value={only} onChange={(e) => setOnly(e.target.value as typeof only)}>
            <option value="all">{t("filterAll")}</option>
            <option value="in">{t("filterIn")}</option>
            <option value="out">{t("filterOut")}</option>
          </select>
        </label>
      </div>
      <AsyncContent resource={tickets} isEmpty={(l) => visible(l).length === 0} empty={<EmptyState title={q ? t("noMatch") : t("ownersEmpty")} />}>
        {(list) => (
          <>
            <div className="hidden overflow-hidden rounded-xl border border-border bg-background md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 font-medium">{t("col.code")}</th>
                    <th className="px-3 py-3 font-medium">{t("col.owner")}</th>
                    <th className="px-3 py-3 font-medium">{t("col.category")}</th>
                    <th className="px-3 py-3 font-medium">{t("col.status")}</th>
                    <th className="px-3 py-3 text-right font-medium">{t("col.order")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visible(list).map((x) => (
                    <tr key={x.id} className="align-top">
                      <td className="px-3 py-2.5 font-mono text-xs text-foreground">{x.code}</td>
                      <td className="max-w-[14rem] px-3 py-2.5">
                        <p className="truncate text-foreground">{x.owner_name || "—"}</p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">{x.owner_email}</p>
                      </td>
                      <td className="px-3 py-2.5 text-foreground">{x.category_name}</td>
                      <td className="px-3 py-2.5">
                        <Status ticket={x} locale={locale} />
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-muted-foreground">#{x.order_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-2 md:hidden">
              {visible(list).map((x) => (
                <li key={x.id} className="space-y-1 rounded-xl border border-border bg-background p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-foreground">{x.code}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">#{x.order_id}</span>
                  </div>
                  <p className="truncate text-sm text-foreground">{x.owner_name || x.owner_email}</p>
                  <p className="text-xs text-muted-foreground">{x.category_name}</p>
                  <Status ticket={x} locale={locale} />
                </li>
              ))}
            </ul>
          </>
        )}
      </AsyncContent>
    </section>
  );
}

function Status({ ticket, locale }: { ticket: OwnerTicket; locale: string }) {
  const t = useTranslations("Backstage.visitors");
  return ticket.is_scanned ? (
    <div className="text-xs">
      <span className="inline-flex items-center gap-1 font-semibold text-success">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {t("in")}
      </span>
      <p className="font-mono text-[11px] text-muted-foreground">
        {formatWib(ticket.scanned_at, locale)}
        {ticket.scanned_by_name ? ` · ${ticket.scanned_by_name}` : ""}
      </p>
    </div>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Circle className="h-3.5 w-3.5" />
      {t("out")}
    </span>
  );
}
