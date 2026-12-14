"use client";

import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, MapPin, ScanLine } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { stGet, type StaffEvent } from "@/lib/staff-session";
import { formatWib } from "@/lib/backoffice";
import { cn } from "@/lib/utils";
import { useApiResource } from "@/hooks/use-api-resource";
import { useNow } from "@/hooks/use-now";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { useStaff } from "@/components/staff/staff-shell";

const isEnded = (e: StaffEvent, now: number) => new Date(e.ends_at).getTime() < now;
const wibDay = (d: string | number) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

/** Event tugas: kartu per event dengan progres check-in & tombol Mulai scan. Selesai dipisah di bawah. */
export default function StaffEventsPage() {
  const t = useTranslations("StaffWeb.events");
  const { account } = useStaff();
  const events = useApiResource("staff:events", () => stGet<StaffEvent[]>("/staff/events"));
  const now = useNow(60_000);

  return (
    <>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
        {account && <p className="mt-1 text-sm text-muted-foreground">{t("subtitle", { organizer: account.organizer.name })}</p>}
      </div>
      <AsyncContent
        resource={events}
        empty={<EmptyState title={t("empty")} description={t("emptyText")} icon={<ScanLine className="h-10 w-10" />} />}
      >
        {(list) => {
          const active = list.filter((e) => !isEnded(e, now));
          const ended = list.filter((e) => isEnded(e, now));
          return (
            <div className="space-y-8">
              {active.length > 0 && (
                <section>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("active")}</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {active.map((e) => (
                      <EventCard key={e.id} event={e} now={now} />
                    ))}
                  </div>
                </section>
              )}
              {ended.length > 0 && (
                <section>
                  <h2 className="mb-3 font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("ended")}</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {ended.map((e) => (
                      <EventCard key={e.id} event={e} now={now} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          );
        }}
      </AsyncContent>
    </>
  );
}

function EventCard({ event: e, now }: { event: StaffEvent; now: number }) {
  const t = useTranslations("StaffWeb.events");
  const locale = useLocale();
  const ended = isEnded(e, now);
  const pct = e.tickets ? Math.round((e.checked_in / e.tickets) * 100) : 0;
  const image = e.banner_url || e.poster_url;
  return (
    <article className={cn("overflow-hidden rounded-2xl border border-border bg-background", ended && "opacity-70")}>
      <div className="relative aspect-[16/7] bg-stage">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {image && <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />}
        <span
          className={cn(
            "absolute left-3 top-3 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest",
            ended ? "bg-foreground/80 text-background" : wibDay(e.date) === wibDay(now) ? "bg-primary text-primary-foreground" : "hidden"
          )}
        >
          {ended ? t("endedBadge") : t("today")}
        </span>
      </div>
      <div className="space-y-3 p-4">
        <div>
          <h3 className="line-clamp-2 font-display text-lg font-bold leading-snug tracking-tight text-foreground">{e.title}</h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" />
            {formatWib(e.date, locale)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{e.venue}</span>
          </p>
        </div>
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{t("checkin", { done: e.checked_in, total: e.tickets })}</p>
        </div>
        <Link
          href={`/staff/events/${e.id}`}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold transition",
            ended ? "border border-border text-foreground hover:bg-surface" : "bg-primary text-primary-foreground hover:brightness-110"
          )}
        >
          <ScanLine className="h-4 w-4" />
          {ended ? t("view") : t("scan")}
        </Link>
      </div>
    </article>
  );
}
