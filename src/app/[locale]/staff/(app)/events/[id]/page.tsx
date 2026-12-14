"use client";

import { useCallback } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, CalendarDays, MapPin, RefreshCw, Wifi } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { stGet, stPost, type StaffEvent, type StaffStats } from "@/lib/staff-session";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useNow } from "@/hooks/use-now";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { ScanStation, type ScanInput, type ScanTicket } from "@/components/scan/scan-station";
import { useStaffError } from "@/components/staff/staff-shell";
import { btn } from "@/components/admin/admin-ui";

/** Event tugas: info event, statistik check-in, lalu stasiun scan (online, keputusan di server). */
export default function StaffEventPage() {
  const t = useTranslations("StaffWeb.event");
  const locale = useLocale();
  const id = Number(useParams<{ id: string }>().id);
  const staffError = useStaffError();
  const events = useApiResource("staff:events", () => stGet<StaffEvent[]>("/staff/events"));
  const stats = useApiResource(`staff:stats:${id}`, () => stGet<StaffStats>(`/staff/events/${id}/stats`));
  const reloadStats = stats.reload;
  const now = useNow(60_000);

  const check = useCallback(
    async (input: ScanInput) => {
      try {
        return (await stPost<{ result: "valid"; ticket: ScanTicket }>(`/staff/events/${id}/scan`, input)).ticket;
      } finally {
        reloadStats();
      }
    },
    [id, reloadStats]
  );

  if (events.loading) return <LoadingState rows={4} />;
  const event = events.data?.find((e) => e.id === id);
  if (events.error !== undefined || !event) return <ErrorState error={events.error} onRetry={events.reload} />;
  const ended = new Date(event.ends_at).getTime() < now;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-5">
        <Link href="/staff" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {t("back")}
        </Link>
        <div>
          <h1 className="font-display text-2xl font-bold leading-tight tracking-tight text-foreground">{event.title}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="h-4 w-4 shrink-0" />
            {formatWib(event.date, locale)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            {event.venue}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["tickets", stats.data?.tickets],
              ["checkedIn", stats.data?.checked_in],
              ["mine", stats.data?.mine],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="rounded-xl border border-border bg-background p-3">
              <p className="font-display text-2xl font-bold tabular-nums text-foreground">{value ?? "–"}</p>
              <p className="mt-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{t(key)}</p>
            </div>
          ))}
        </div>
        <button type="button" onClick={reloadStats} className={btn.ghost}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t("refresh")}
        </button>
        <p className="flex items-start gap-2 rounded-lg bg-info-subtle px-3 py-2.5 text-xs leading-relaxed text-info">
          <Wifi className="mt-0.5 h-4 w-4 shrink-0" />
          {t("online")}
        </p>
      </div>

      <div className="lg:col-span-7">
        {ended ? (
          <p role="status" className="rounded-2xl border border-border bg-background p-6 text-center text-sm text-muted-foreground">
            {t("ended")}
          </p>
        ) : (
          <ScanStation check={check} errorText={staffError} />
        )}
      </div>
    </div>
  );
}
