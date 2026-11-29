"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Plus, Smartphone, UserMinus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { bsGet, bsPut } from "@/lib/backstage-session";
import { formatWib } from "@/lib/backoffice";
import type { EventStaff } from "@/lib/staff";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { btn, labelCls } from "@/components/admin/admin-ui";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

/**
 * Staff event: tugaskan petugas gate (staff milik EO event ini). Mengeluarkan staff = penugasan dicabut;
 * scan sebelum pencabutan tetap diterima saat sinkron (PLAN-v3 §7.3).
 */
export default function EventStaffPage() {
  const t = useTranslations("Backstage.staff");
  const locale = useLocale();
  const backstageError = useAdminError();
  const ready = useBackstageSession().ready;
  const { event } = useWorkspaceEvent();
  const data = useApiResource(ready ? `bs-event-staff-${event.id}` : null, () => bsGet<EventStaff>(`/backstage/events/${event.id}/staff`));
  const [busy, setBusy] = useState(false);

  async function setIds(ids: number[], success: string) {
    setBusy(true);
    try {
      await bsPut(`/backstage/events/${event.id}/staff`, { staff_ids: ids });
      toast.success(success);
      data.reload();
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("eventTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("eventHint")}</p>
        </div>
        <Link href="/backstage/staff" className={btn.outline}>
          {t("manageAccounts")}
        </Link>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-info-subtle px-3 py-2 text-xs leading-relaxed text-info">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
        {t("mobileInfo")}
      </p>
      <AsyncContent resource={data} isEmpty={() => false}>
        {(d) => {
          const assignedIds = d.assigned.map((s) => s.id);
          return (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-border bg-background p-4">
                <p className={labelCls}>{t("assigned", { n: d.assigned.length })}</p>
                {d.assigned.length === 0 ? (
                  <p className="text-sm text-muted-foreground">{t("assignedEmpty")}</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {d.assigned.map((s) => (
                      <li key={s.id} className="flex items-center gap-3 py-2">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">{s.name}</span>
                          <span className="block truncate font-mono text-[11px] text-muted-foreground">
                            {s.email} · {t("since", { at: formatWib(s.assigned_at, locale) })} · {t("scans", { n: s.scan_count })}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          className={cn(btn.ghost, "hover:text-destructive")}
                          onClick={() => {
                            if (window.confirm(t("confirmUnassign", { name: s.name })))
                              setIds(assignedIds.filter((x) => x !== s.id), t("unassigned"));
                          }}
                        >
                          <UserMinus className="h-4 w-4" />
                          {t("unassign")}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-xl border border-border bg-background p-4">
                <p className={labelCls}>{t("available")}</p>
                {d.available.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t("availableEmpty")}{" "}
                    <Link href="/backstage/staff" className="font-semibold text-primary hover:underline">
                      {t("createStaff")}
                    </Link>
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {d.available.map((s) => (
                      <li key={s.id}>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setIds([...assignedIds, s.id], t("assignedToast", { name: s.name }))}
                          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface disabled:opacity-50"
                        >
                          <Plus className="h-4 w-4 text-primary" />
                          <span className="min-w-0 flex-1 truncate text-foreground">{s.name}</span>
                          <span className="truncate font-mono text-[11px] text-muted-foreground">{s.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        }}
      </AsyncContent>
    </section>
  );
}
