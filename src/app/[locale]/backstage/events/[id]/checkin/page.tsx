"use client";

import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { bsGet } from "@/lib/backstage-session";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { AsyncContent, EmptyState, ErrorState } from "@/components/states/async-states";
import { ChartState, Kpi, Panel } from "@/components/backstage/dashboard-parts";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";
import { BarChart } from "@/components/charts/bar-chart";
import { Bar } from "@/components/charts/bar";
import { BarXAxis } from "@/components/charts/bar-x-axis";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip";

type CheckinStats = {
  tickets: number;
  checked_in: number;
  not_checked_in: number;
  conflicts: number;
  per_category: { category_id: number; name: string; tickets: number; checked_in: number }[];
  per_hour: { hour: string; checked_in: number }[];
  per_scanner: { name: string; role: "staff" | "organizer" | "admin"; device: string; checked_in: number }[];
};
type Conflict = {
  id: number;
  ticket_id: number | null;
  ticket_code: string;
  reason: "already_scanned" | "lost_first_scan" | "revoked" | "not_assigned" | "staff_inactive" | "wrong_event";
  scanned_at: string;
  received_at: string;
  device_id: string;
  scanned_by_name: string | null;
  winner_scanned_at: string | null;
  winner_device: string | null;
  winner_name: string | null;
  owner_name: string | null;
  category_name: string | null;
};

/** Validasi > Statistik check-in: KPI, check-in per jam (WIB), per petugas/perangkat, dan scan ganda dari sinkron offline. */
export default function EventCheckinPage() {
  const t = useTranslations("Backstage.checkin");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const { event } = useWorkspaceEvent();
  const stats = useApiResource(ready ? `bs-checkin-${event.id}` : null, () => bsGet<CheckinStats>(`/backstage/events/${event.id}/stats/checkin`));
  const conflicts = useApiResource(ready ? `bs-conflicts-${event.id}` : null, () => bsGet<Conflict[]>(`/backstage/events/${event.id}/scan-conflicts`));

  return (
    <section className="space-y-4">
      <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("title")}</h2>
      {stats.loading ? (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" role="status" aria-busy>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : stats.error !== undefined || !stats.data ? (
        <ErrorState error={stats.error} onRetry={stats.reload} />
      ) : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Kpi label={t("checkedIn")} value={String(stats.data.checked_in)} note={t("ofTickets", { n: stats.data.tickets })} />
          <Kpi label={t("notCheckedIn")} value={String(stats.data.not_checked_in)} />
          <Kpi
            label={t("rate")}
            value={`${stats.data.tickets ? Math.round((stats.data.checked_in / stats.data.tickets) * 100) : 0}%`}
          />
          <Kpi label={t("conflicts")} value={String(stats.data.conflicts)} tone={stats.data.conflicts > 0 ? "warning" : undefined} note={t("conflictsNote")} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Panel title={t("perHourTitle")} caption={t("perHourCaption")}>
          <ChartState resource={stats} isEmpty={(d) => d.per_hour.length === 0} empty={<EmptyState title={t("empty")} description={t("emptyText")} />}>
            {(d) => (
              <BarChart data={d.per_hour.map((h) => ({ hour: h.hour.slice(11, 16), checked_in: h.checked_in }))} xDataKey="hour" aspectRatio="2 / 1">
                <Grid horizontal />
                <Bar dataKey="checked_in" fill="var(--chart-line-primary)" lineCap="round" />
                <BarXAxis />
                <ChartTooltip />
              </BarChart>
            )}
          </ChartState>
        </Panel>
        <Panel title={t("perScannerTitle")} caption={t("perScannerCaption")}>
          <ChartState resource={stats} isEmpty={(d) => d.per_scanner.length === 0} empty={<EmptyState title={t("empty")} />}>
            {(d) => (
              <ul className="divide-y divide-border text-sm">
                {d.per_scanner.map((s, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-foreground">{s.name}</span>
                      <span className="block truncate font-mono text-[11px] text-muted-foreground">
                        {t(`role.${s.role}`)} · {s.device || "—"}
                      </span>
                    </span>
                    <span className="font-mono text-foreground">{s.checked_in}</span>
                  </li>
                ))}
              </ul>
            )}
          </ChartState>
        </Panel>
      </div>

      <Panel title={t("conflictTitle")} caption={t("conflictCaption")}>
        <AsyncContent
          resource={conflicts}
          empty={<EmptyState className="border-0 py-6" title={t("conflictEmpty")} description={t("conflictEmptyText")} />}
        >
          {(list) => (
            <ul className="space-y-3">
              {list.map((c) => (
                <li key={c.id} className="rounded-lg border border-warning/30 bg-warning/5 p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <AlertTriangle className="h-4 w-4 text-warning" />
                      {t(`reason.${c.reason}`)}
                    </p>
                    <span className="font-mono text-xs text-muted-foreground">{c.ticket_code}</span>
                  </div>
                  {(c.owner_name || c.category_name) && (
                    <p className="mt-1 text-xs text-muted-foreground">{[c.owner_name, c.category_name].filter(Boolean).join(" · ")}</p>
                  )}
                  <dl className="mt-2 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="font-mono uppercase tracking-widest text-muted-foreground">{t("thisScan")}</dt>
                      <dd className="font-mono text-foreground">
                        {formatWib(c.scanned_at, locale)} · {c.scanned_by_name ?? "—"} · {c.device_id || "—"}
                      </dd>
                    </div>
                    {c.winner_scanned_at && (
                      <div>
                        <dt className="font-mono uppercase tracking-widest text-muted-foreground">{t("firstScan")}</dt>
                        <dd className="font-mono text-foreground">
                          {formatWib(c.winner_scanned_at, locale)} · {c.winner_name ?? "—"} · {c.winner_device || "—"}
                        </dd>
                      </div>
                    )}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </AsyncContent>
      </Panel>
    </section>
  );
}
