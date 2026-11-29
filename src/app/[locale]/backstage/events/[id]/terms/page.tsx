"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { bsPut } from "@/lib/backstage-session";
import { termsToHtml, type TermsGroup } from "@/lib/backoffice";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import ConcertTerms from "@/components/concerts/concert-terms";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

const moveItem = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};

/** Syarat & Ketentuan: kelompok berjudul + poin per poin; pratinjau memakai ConcertTerms (halaman pelanggan). */
export default function EventTermsPage() {
  const t = useTranslations("Backstage.content");
  const backstageError = useAdminError();
  const { event, reload } = useWorkspaceEvent();
  const [groups, setGroups] = useState<TermsGroup[]>(() =>
    event.terms.length ? event.terms.map((g) => ({ title: g.title, items: [...g.items] })) : [{ title: "", items: [""] }]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (gi: number, change: (g: TermsGroup) => TermsGroup) => setGroups((list) => list.map((g, i) => (i === gi ? change(g) : g)));
  const clean = groups
    .map((g) => ({ title: g.title.trim(), items: g.items.map((i) => i.trim()).filter(Boolean) }))
    .filter((g) => g.title || g.items.length);
  const dirty = JSON.stringify(clean) !== JSON.stringify(event.terms);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await bsPut(`/backstage/events/${event.id}/terms`, { terms: clean });
      toast.success(t("termsSaved"));
      reload();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("termsTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("termsHint")}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <ol className="space-y-3">
            {groups.map((g, gi) => (
              <li key={gi} className="space-y-3 rounded-xl border border-border bg-background p-4">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`terms-g-${gi}`} className={labelCls}>
                      {t("groupTitle", { n: gi + 1 })}
                    </label>
                    <input
                      id={`terms-g-${gi}`}
                      className={inputCls}
                      value={g.title}
                      maxLength={120}
                      placeholder={t("groupPlaceholder")}
                      onChange={(e) => update(gi, (x) => ({ ...x, title: e.target.value }))}
                    />
                  </div>
                  <div className="flex shrink-0 gap-0.5 pb-1">
                    <button type="button" className={btn.ghost} disabled={gi === 0} aria-label={t("groupUp")} onClick={() => setGroups((l) => moveItem(l, gi, gi - 1))}>
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className={btn.ghost}
                      disabled={gi === groups.length - 1}
                      aria-label={t("groupDown")}
                      onClick={() => setGroups((l) => moveItem(l, gi, gi + 1))}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      className={cn(btn.ghost, "hover:text-destructive")}
                      aria-label={t("groupDelete")}
                      onClick={() => setGroups((l) => l.filter((_, i) => i !== gi))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <ol className="space-y-2">
                  {g.items.map((item, ii) => (
                    <li key={ii} className="flex items-start gap-2">
                      <span className="mt-2 w-6 shrink-0 text-right font-mono text-xs text-muted-foreground">{ii + 1}.</span>
                      <label className="min-w-0 flex-1">
                        <span className="sr-only">{t("itemLabel", { n: ii + 1 })}</span>
                        <textarea
                          rows={2}
                          className={inputCls}
                          value={item}
                          maxLength={1000}
                          onChange={(e) => update(gi, (x) => ({ ...x, items: x.items.map((v, i) => (i === ii ? e.target.value : v)) }))}
                        />
                      </label>
                      <button
                        type="button"
                        className={cn(btn.ghost, "mt-1 hover:text-destructive")}
                        aria-label={t("itemDelete", { n: ii + 1 })}
                        onClick={() => update(gi, (x) => ({ ...x, items: x.items.filter((_, i) => i !== ii) }))}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ol>
                <button type="button" className={btn.ghost} onClick={() => update(gi, (x) => ({ ...x, items: [...x.items, ""] }))}>
                  <Plus className="h-3.5 w-3.5" />
                  {t("addItem")}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className={btn.outline} onClick={() => setGroups((l) => [...l, { title: "", items: [""] }])} disabled={groups.length >= 30}>
            <Plus className="h-4 w-4" />
            {t("addGroup")}
          </button>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-3">
            {dirty && <span className="font-mono text-[11px] uppercase tracking-widest text-warning">{t("unsaved")}</span>}
            <button type="button" disabled={saving || !dirty} onClick={save} className={btn.primary}>
              {saving ? t("saving") : t("save")}
            </button>
          </div>
        </div>
        <div className="min-w-0">
          <p className={labelCls}>{t("previewCustomer")}</p>
          <div className="rounded-xl border border-border bg-background p-4">
            {clean.length ? <ConcertTerms terms={termsToHtml(clean)} /> : <p className="text-sm text-muted-foreground">{t("termsEmpty")}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
