"use client";

import { useDeferredValue, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Ban, Check, ExternalLink, RotateCcw, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { bsGet, bsPost } from "@/lib/backstage-session";
import { formatWib } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent, EmptyState } from "@/components/states/async-states";
import { AdminPageHeader, btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { OrganizerStatusBadge, type Organizer } from "@/components/backstage/organizer-status-badge";
import { LegalReview } from "@/components/backstage/legal-review";

type Tab = "review" | "unverified" | "active" | "rejected" | "suspended" | "all";
const TABS: Tab[] = ["review", "unverified", "active", "suspended", "rejected", "all"];
const tabFilter: Record<Tab, (o: Organizer) => boolean> = {
  review: (o) => o.status === "pending" && !!o.email_verified_at,
  unverified: (o) => o.status === "pending" && !o.email_verified_at,
  active: (o) => o.status === "active",
  rejected: (o) => o.status === "rejected",
  suspended: (o) => o.status === "suspended",
  all: () => true,
};

/** Verifikasi EO (admin): antrian pendaftaran + panel detail (setujui / tolak + alasan / tangguhkan + alasan / aktifkan lagi). */
export default function OrganizersPage() {
  const t = useTranslations("Backstage.organizers");
  const locale = useLocale();
  const ready = useBackstageSession().ready;
  const [tab, setTab] = useState<Tab>("review");
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim());
  const [selected, setSelected] = useState<number | null>(null);
  const path = `/admin/organizers${q ? `?q=${encodeURIComponent(q)}` : ""}`;
  const list = useApiResource(ready ? path : null, () => bsGet<Organizer[]>(path));
  useBackstageUnauthorized(list.error);
  const counts = Object.fromEntries(TABS.map((k) => [k, (list.data ?? []).filter((o) => !o.is_official && tabFilter[k](o)).length])) as Record<Tab, number>;
  const visible = (rows: Organizer[]) => rows.filter((o) => !o.is_official && tabFilter[tab](o));
  const current = list.data?.find((o) => o.id === selected);

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} />
      <div className="mb-4 space-y-3">
        <div role="tablist" aria-label={t("tabsLabel")} className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {TABS.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => {
                setTab(k);
                setSelected(null);
              }}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                tab === k ? "border-foreground bg-foreground text-background" : "border-border bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`tab.${k}`)}
              {list.data && <span className="font-mono">{counts[k]}</span>}
            </button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">{t("search")}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" className={cn(inputCls, "pl-9")} placeholder={t("searchPlaceholder")} value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={cn("min-w-0 lg:col-span-7", !current && "lg:col-span-12")}>
          <AsyncContent resource={list} isEmpty={(rows) => visible(rows).length === 0} empty={<EmptyState title={t(`empty.${tab}`)} />}>
            {(rows) => (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-background">
                {visible(rows).map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(o.id)}
                      aria-current={selected === o.id ? "true" : undefined}
                      className={cn("flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-surface", selected === o.id && "bg-surface")}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-foreground">{o.name}</span>
                        <span className="block truncate font-mono text-xs text-muted-foreground">{o.email}</span>
                        <span className="block font-mono text-[11px] text-muted-foreground">{t("registered", { at: formatWib(o.created_at, locale) })}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <OrganizerStatusBadge status={o.status} />
                        {o.status === "pending" && (
                          <span className="font-mono text-[10px] text-muted-foreground">{o.email_verified_at ? t("emailVerified") : t("emailUnverified")}</span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </AsyncContent>
        </div>
        {current && <OrganizerPanel key={current.id} organizer={current} onClose={() => setSelected(null)} onChanged={list.reload} />}
      </div>
    </>
  );
}

function OrganizerPanel({ organizer: o, onClose, onChanged }: { organizer: Organizer; onClose: () => void; onChanged: () => void }) {
  const t = useTranslations("Backstage.organizers");
  const locale = useLocale();
  const backstageError = useAdminError();
  const [busy, setBusy] = useState(false);
  const [reasonFor, setReasonFor] = useState<"reject" | "suspend" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function act(action: "approve" | "reject" | "suspend" | "unsuspend") {
    if ((action === "reject" || action === "suspend") && reason.trim().length < 3) return setError(t("errReason"));
    if (action === "approve" && !window.confirm(t("confirmApprove", { name: o.name }))) return;
    if (action === "unsuspend" && !window.confirm(t("confirmUnsuspend", { name: o.name }))) return;
    setBusy(true);
    setError(null);
    try {
      await bsPost(`/admin/organizers/${o.id}/${action}`, action === "reject" || action === "suspend" ? { reason: reason.trim() } : undefined);
      toast.success(t(`done.${action}`));
      setReasonFor(null);
      setReason("");
      onChanged();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setBusy(false);
    }
  }

  const row = (label: string, value: React.ReactNode, wide = false) => (
    <div className={cn("min-w-0", wide && "col-span-2")}>
      <dt className={labelCls}>{label}</dt>
      <dd className="break-words text-sm text-foreground">{value || "—"}</dd>
    </div>
  );

  return (
    <>
      <button type="button" aria-label={t("close")} onClick={onClose} className="fixed inset-0 z-40 bg-foreground/40 lg:hidden" />
      <aside
        aria-label={t("detailTitle", { name: o.name })}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] lg:sticky lg:top-6 lg:z-auto lg:col-span-5 lg:max-h-none lg:self-start lg:rounded-xl lg:border"
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold tracking-tight text-foreground">{o.name}</h2>
            <OrganizerStatusBadge status={o.status} />
          </div>
          <button type="button" onClick={onClose} className={btn.ghost} aria-label={t("close")}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {row(t("email"), <span className="font-mono text-xs">{o.email}</span>, true)}
          {row(t("whatsapp"), <span className="font-mono text-xs">{o.whatsapp}</span>)}
          {row(t("emailStatus"), o.email_verified_at ? t("verifiedAt", { at: formatWib(o.email_verified_at, locale) }) : t("emailUnverified"))}
          {row(t("eventTypes"), o.event_types, true)}
          {row(
            t("socialLink"),
            o.social_link ? (
              <a href={o.social_link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                {o.social_link}
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null,
            true
          )}
          {row(t("registeredAt"), <span className="font-mono text-xs">{formatWib(o.created_at, locale)}</span>)}
          {row(t("reviewed"), o.reviewed_at ? `${formatWib(o.reviewed_at, locale)}${o.reviewed_by_name ? ` · ${o.reviewed_by_name}` : ""}` : null)}
          {row(t("events"), <span className="font-mono">{o.event_count}</span>)}
          {row(t("staff"), <span className="font-mono">{o.staff_count}</span>)}
          {o.status === "rejected" && row(t("rejectionReason"), o.rejection_reason, true)}
          {o.status === "suspended" && row(t("suspensionReason"), o.suspension_reason, true)}
        </dl>

        {reasonFor && (
          <div className="mt-4">
            <label htmlFor="org-reason" className={labelCls}>
              {t(reasonFor === "reject" ? "rejectReasonLabel" : "suspendReasonLabel")}
            </label>
            <textarea id="org-reason" rows={3} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} autoFocus />
            <p className="mt-1 text-xs text-muted-foreground">{t("reasonHint")}</p>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {o.status === "pending" && !reasonFor && (
            <>
              <button type="button" disabled={busy} className={btn.danger} onClick={() => setReasonFor("reject")}>
                <X className="h-4 w-4" />
                {t("reject")}
              </button>
              <button
                type="button"
                disabled={busy || !o.email_verified_at}
                title={!o.email_verified_at ? t("needVerified") : undefined}
                className={btn.primary}
                onClick={() => act("approve")}
              >
                <Check className="h-4 w-4" />
                {t("approve")}
              </button>
            </>
          )}
          {o.status === "active" && !reasonFor && (
            <button type="button" disabled={busy} className={cn(btn.danger, "sm:col-span-2")} onClick={() => setReasonFor("suspend")}>
              <Ban className="h-4 w-4" />
              {t("suspend")}
            </button>
          )}
          {o.status === "suspended" && (
            <button type="button" disabled={busy} className={cn(btn.primary, "sm:col-span-2")} onClick={() => act("unsuspend")}>
              <RotateCcw className="h-4 w-4" />
              {t("unsuspend")}
            </button>
          )}
          {reasonFor && (
            <>
              <button type="button" className={btn.outline} onClick={() => setReasonFor(null)}>
                {t("cancel")}
              </button>
              <button type="button" disabled={busy} className={btn.danger} onClick={() => act(reasonFor)}>
                {t(reasonFor === "reject" ? "confirmReject" : "confirmSuspend")}
              </button>
            </>
          )}
        </div>
        {o.status === "pending" && !o.email_verified_at && <p className="mt-2 text-xs text-muted-foreground">{t("needVerified")}</p>}
        <p className="mt-3 text-xs text-muted-foreground">{t("emailNote")}</p>
        <LegalReview organizerId={o.id} />
      </aside>
    </>
  );
}
