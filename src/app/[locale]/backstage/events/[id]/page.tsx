"use client";

import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { formatWib } from "@/lib/backoffice";
import { labelCls, QuotaBar } from "@/components/admin/admin-ui";
import { publishBlockers, useWorkspaceEvent } from "@/components/backstage/event-workspace";

/** Ringkasan ruang kerja: kelengkapan (syarat publish + saran), kuota, check-in, tenggat. DESIGN §4 Modular. */
export default function EventOverviewPage() {
  const t = useTranslations("Backstage.overview");
  const locale = useLocale();
  const { event: ev } = useWorkspaceEvent();
  const base = `/backstage/events/${ev.id}`;
  const blockers = publishBlockers(ev);
  const checks: { key: string; done: boolean; required: boolean; href: string }[] = [
    { key: "description", done: !blockers.description, required: true, href: `${base}/description` },
    { key: "category", done: !blockers.categories, required: true, href: `${base}/tickets` },
    { key: "banner", done: !!ev.banner_url, required: false, href: `${base}/settings` },
    { key: "poster", done: !!ev.poster_url, required: false, href: `${base}/settings` },
    { key: "gallery", done: (ev.gallery?.length ?? 0) > 0, required: false, href: `${base}/gallery` },
    { key: "terms", done: (ev.terms?.length ?? 0) > 0, required: false, href: `${base}/terms` },
  ];
  const done = checks.filter((c) => c.done).length;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <section className="rounded-xl border border-border bg-background p-4 sm:p-6 md:col-span-2">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("checklistTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("checklistHint")}</p>
          </div>
          <p className="font-mono text-xs text-muted-foreground">{t("progress", { done, total: checks.length })}</p>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.key}>
              <Link
                href={c.href}
                className="group flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 transition-colors hover:border-primary/40"
              >
                {c.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                ) : (
                  <Circle className={cn("h-5 w-5 shrink-0", c.required ? "text-warning" : "text-muted-foreground/60")} />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{t(`check.${c.key}`)}</span>
                  <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    {c.required ? t("required") : t("recommended")}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
        <p className={labelCls}>{t("quota")}</p>
        <p className="mb-3 font-display text-2xl font-bold text-foreground">
          {ev.total_sold ?? 0}
          <span className="text-base text-muted-foreground"> / {ev.total_quota ?? 0}</span>
        </p>
        <QuotaBar quota={ev.total_quota ?? 0} sold={ev.total_sold ?? 0} pending={ev.total_pending ?? 0} />
        <p className="mt-3 font-mono text-xs text-muted-foreground">
          {t("categories", { active: ev.active_category_count ?? 0, total: ev.category_count ?? 0 })}
        </p>
      </section>

      <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
        <p className={labelCls}>{t("salesWindow")}</p>
        <p className="font-mono text-sm leading-6 text-foreground">
          {formatWib(ev.sales_start_at, locale)}
          <br />→ {formatWib(ev.sales_end_at, locale)}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{t("salesWindowHint")}</p>
        <p className={cn(labelCls, "mt-4")}>{t("checkedIn")}</p>
        <p className="font-display text-2xl font-bold text-foreground">
          {ev.checked_in ?? 0}
          <span className="text-base text-muted-foreground"> / {ev.total_sold ?? 0}</span>
        </p>
      </section>
    </div>
  );
}
