"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, History, XCircle } from "lucide-react";
import { stGet, type StaffEvent, type StaffScan } from "@/lib/staff-session";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { inputCls, labelCls } from "@/components/admin/admin-ui";

const REASONS = ["already_scanned", "lost_first_scan", "revoked", "not_assigned", "staff_inactive", "wrong_event"] as const;

/** Riwayat scan petugas dari server (web & app), terbaru dulu, bisa disaring per event. */
export default function StaffHistoryPage() {
  const t = useTranslations("StaffWeb.history");
  const locale = useLocale();
  const [eventId, setEventId] = useState("");
  const events = useApiResource("staff:events", () => stGet<StaffEvent[]>("/staff/events"));
  const path = eventId ? `/staff/scans?event_id=${eventId}` : "/staff/scans";
  const scans = useApiResource(path, () => stGet<StaffScan[]>(path));

  const reasonText = (r: string | null) => ((REASONS as readonly string[]).includes(r ?? "") ? t(`reasons.${r as (typeof REASONS)[number]}`) : t("rejected"));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <label className="w-full sm:w-64">
          <span className={labelCls}>{t("filter")}</span>
          <select className={inputCls} value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="">{t("all")}</option>
            {events.data?.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <AsyncContent
        resource={scans}
        loadingRows={6}
        empty={<EmptyState title={t("empty")} description={t("emptyText")} icon={<History className="h-10 w-10" />} />}
      >
        {(list) => (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
            {list.map((s, i) => (
              <li key={`${s.code}-${s.at}-${i}`} className="flex items-center gap-3 px-4 py-3">
                {s.status === "valid" ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                ) : (
                  <XCircle className="h-5 w-5 shrink-0 text-destructive" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {s.status === "valid" ? s.owner_name || s.code : reasonText(s.reason)}
                  </p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {[s.code, s.category_name, eventId ? null : s.event_title].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-[11px] text-foreground">{formatWib(s.at, locale)}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {t("via", { device: s.device === "web" ? t("web") : t("app") })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AsyncContent>
    </>
  );
}
