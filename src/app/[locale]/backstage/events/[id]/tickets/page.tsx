"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import { bsDelete, bsPatch, bsPost, bsPut } from "@/lib/backstage-session";
import { formatWib, fromWibInput, toNumber, toWibInput, type StudioCategory } from "@/lib/backoffice";
import { useAdminError } from "@/hooks/use-admin-error";
import { EmptyState } from "@/components/states/async-states";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { CategoryStatusBadge } from "@/components/backstage/category-status-badge";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";

export default function TicketCategoriesPage() {
  return (
    <Suspense>
      <TicketCategories />
    </Suspense>
  );
}

type Draft = { name: string; price: string; quota: string; benefits: string; start: string; end: string; active: boolean; mode: "section" | "seat" };
const toDraft = (c?: StudioCategory): Draft => ({
  name: c?.name ?? "",
  price: c ? String(toNumber(c.price)) : "",
  quota: c ? String(c.quota) : "",
  benefits: c?.benefits ?? "",
  start: toWibInput(c?.sales_start_at),
  end: toWibInput(c?.sales_end_at),
  active: c?.is_active ?? true,
  mode: c?.selection_mode ?? "section",
});

/**
 * Kategori tiket (DESIGN §4 Baseline): tabel No, Nama, Harga, Terjual/Kuota, Aktif, Periode penjualan, Aksi.
 * < md: kartu. Form tambah/ubah di dialog.
 */
function TicketCategories() {
  const t = useTranslations("Backstage.tickets");
  const locale = useLocale();
  const backstageError = useAdminError();
  const { event, reload } = useWorkspaceEvent();
  const justCreated = useSearchParams().get("created") === "1";
  const [editing, setEditing] = useState<StudioCategory | "new" | null>(null);
  const [toggling, setToggling] = useState<number | null>(null);
  const cats = event.ticket_categories;

  async function toggle(c: StudioCategory) {
    setToggling(c.id);
    try {
      await bsPatch(`/backstage/ticket-categories/${c.id}/active`, { is_active: !c.is_active });
      toast.success(c.is_active ? t("deactivated") : t("activated"));
      reload();
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setToggling(null);
    }
  }

  async function remove(c: StudioCategory) {
    if (!window.confirm(t("confirmDelete", { name: c.name }))) return;
    try {
      await bsDelete(`/backstage/ticket-categories/${c.id}`);
      toast.success(t("deleted"));
      reload();
    } catch (err) {
      toast.error(backstageError(err));
    }
  }

  const period = (c: StudioCategory) =>
    c.sales_start_at || c.sales_end_at ? (
      <span className="font-mono text-xs leading-5 text-foreground">
        {formatWib(c.sales_start_at ?? event.sales_start_at, locale)}
        <br />→ {formatWib(c.sales_end_at ?? event.sales_end_at, locale)}
      </span>
    ) : (
      <span className="text-xs text-muted-foreground">{t("followsEvent")}</span>
    );

  const Toggle = ({ c }: { c: StudioCategory }) => (
    <button
      type="button"
      role="switch"
      aria-checked={c.is_active}
      aria-label={t("activeLabel", { name: c.name })}
      disabled={toggling === c.id}
      onClick={() => toggle(c)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50",
        c.is_active ? "bg-success" : "bg-muted-foreground/30"
      )}
    >
      <span className={cn("inline-block h-5 w-5 rounded-full bg-background shadow transition-transform", c.is_active ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  );

  const addBtn = (
    <button type="button" className={btn.primary} onClick={() => setEditing("new")}>
      <Plus className="h-4 w-4" />
      {t("add")}
    </button>
  );

  return (
    <section className="space-y-4">
      {justCreated && cats.length === 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="font-semibold text-foreground">{t("createdTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("createdText")}</p>
            </div>
          </div>
          {addBtn}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("title")}</h2>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        {cats.length > 0 && addBtn}
      </div>

      {cats.length === 0 ? (
        <EmptyState title={t("emptyTitle")} description={t("emptyText")} action={justCreated ? undefined : addBtn} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-border bg-background md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="w-10 px-3 py-3 font-medium">{t("col.no")}</th>
                  <th className="px-3 py-3 font-medium">{t("col.name")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("col.price")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("col.sold")}</th>
                  <th className="px-3 py-3 font-medium">{t("col.active")}</th>
                  <th className="px-3 py-3 font-medium">{t("col.period")}</th>
                  <th className="px-3 py-3 text-right font-medium">{t("col.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {cats.map((c, i) => (
                  <tr key={c.id} className={cn("align-top", !c.is_active && "bg-surface/60")}>
                    <td className="px-3 py-3 font-mono text-xs text-muted-foreground">{i + 1}</td>
                    <td className="max-w-[14rem] px-3 py-3">
                      <p className="truncate font-semibold text-foreground">{c.name}</p>
                      {c.selection_mode === "seat" && <p className="text-[11px] text-info">{t("modeSeatBadge")}</p>}
                      {c.sales_status && (
                        <div className="mt-1">
                          <CategoryStatusBadge status={c.sales_status} />
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono">{formatIDR(toNumber(c.price))}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono">
                      {c.sold}
                      <span className="text-muted-foreground">/{c.quota}</span>
                      {(c.pending ?? 0) > 0 && <span className="block text-[11px] text-warning">{t("pending", { n: c.pending ?? 0 })}</span>}
                    </td>
                    <td className="px-3 py-3">
                      <Toggle c={c} />
                    </td>
                    <td className="px-3 py-3">{period(c)}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" className={btn.ghost} onClick={() => setEditing(c)}>
                          <Pencil className="h-3.5 w-3.5" />
                          {t("edit")}
                        </button>
                        <button type="button" className={cn(btn.ghost, "hover:text-destructive")} onClick={() => remove(c)}>
                          <Trash2 className="h-3.5 w-3.5" />
                          <span className="sr-only">{t("delete")}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {cats.map((c, i) => (
              <li key={c.id} className={cn("space-y-3 rounded-xl border border-border bg-background p-4", !c.is_active && "bg-surface")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-muted-foreground">#{i + 1}</p>
                    <p className="truncate font-semibold text-foreground">{c.name}</p>
                    {c.sales_status && (
                      <div className="mt-1">
                        <CategoryStatusBadge status={c.sales_status} />
                      </div>
                    )}
                  </div>
                  <Toggle c={c} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className={labelCls}>{t("col.price")}</dt>
                    <dd className="font-mono">{formatIDR(toNumber(c.price))}</dd>
                  </div>
                  <div>
                    <dt className={labelCls}>{t("col.sold")}</dt>
                    <dd className="font-mono">
                      {c.sold}/{c.quota}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className={labelCls}>{t("col.period")}</dt>
                    <dd>{period(c)}</dd>
                  </div>
                </dl>
                <div className="flex gap-2">
                  <button type="button" className={cn(btn.outline, "flex-1 py-1.5")} onClick={() => setEditing(c)}>
                    <Pencil className="h-3.5 w-3.5" />
                    {t("edit")}
                  </button>
                  <button type="button" className={cn(btn.danger, "py-1.5")} onClick={() => remove(c)} aria-label={t("delete")}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {editing && (
        <CategoryDialog
          eventId={event.id}
          category={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </section>
  );
}

function CategoryDialog({
  eventId,
  category,
  onClose,
  onSaved,
}: {
  eventId: number;
  category?: StudioCategory;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("Backstage.tickets");
  const backstageError = useAdminError();
  const ref = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState<Draft>(() => toDraft(category));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const set = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setD((x) => ({ ...x, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(d.price);
    const quota = Number(d.quota);
    if (!d.name.trim()) return setError(t("errName"));
    if (d.price === "" || !Number.isFinite(price) || price < 0) return setError(t("errPrice"));
    // kategori kursi bernomor: kuota mengikuti jumlah kursi (dihitung server dari peta venue)
    if (d.mode === "section" && (!Number.isInteger(quota) || quota < 1)) return setError(t("errQuota"));
    if (d.start && d.end && d.end <= d.start) return setError(t("errPeriod"));
    setSaving(true);
    setError(null);
    const body = {
      name: d.name.trim(),
      price,
      quota: d.mode === "seat" ? Math.max(1, Number.isInteger(quota) && quota > 0 ? quota : 1) : quota,
      benefits: d.benefits.trim(),
      sales_start_at: fromWibInput(d.start),
      sales_end_at: fromWibInput(d.end),
      is_active: d.active,
      selection_mode: d.mode,
    };
    try {
      if (category) await bsPut(`/backstage/ticket-categories/${category.id}`, body);
      else await bsPost(`/backstage/events/${eventId}/ticket-categories`, body);
      toast.success(category ? t("updated") : t("added"));
      onSaved();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="cat-dialog-title"
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-border bg-background p-0 text-foreground backdrop:bg-foreground/40"
    >
      <form onSubmit={save} noValidate className="space-y-4 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="cat-dialog-title" className="font-display text-lg font-bold tracking-tight">
            {category ? t("editTitle") : t("addTitle")}
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label={t("close")} className="rounded-lg p-1 hover:bg-surface">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div>
          <label htmlFor="cat-name" className={labelCls}>
            {t("name")}
          </label>
          <input id="cat-name" className={inputCls} value={d.name} onChange={set("name")} maxLength={80} autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cat-price" className={labelCls}>
              {t("price")}
            </label>
            <input id="cat-price" type="number" min={0} step={1000} inputMode="numeric" className={`${inputCls} font-mono`} value={d.price} onChange={set("price")} />
          </div>
          <div>
            <label htmlFor="cat-quota" className={labelCls}>
              {t("quota")}
            </label>
            <input id="cat-quota" type="number" min={1} step={1} inputMode="numeric" disabled={d.mode === "seat"} className={`${inputCls} font-mono disabled:bg-muted disabled:text-muted-foreground`} value={d.quota} onChange={set("quota")} />
          </div>
        </div>
        <fieldset className="space-y-2">
          <legend className={labelCls}>{t("mode")}</legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(["section", "seat"] as const).map((m) => (
              <label
                key={m}
                className={cn(
                  "flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm",
                  d.mode === m ? "border-primary bg-primary/5" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="cat-mode"
                  value={m}
                  checked={d.mode === m}
                  disabled={!!category && (category.sold > 0 || (category.pending ?? 0) > 0)}
                  onChange={() => setD((x) => ({ ...x, mode: m }))}
                  className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                />
                <span>
                  <span className="block font-semibold text-foreground">{t(`modes.${m}`)}</span>
                  <span className="block text-xs text-muted-foreground">{t(`modes.${m}Hint`)}</span>
                </span>
              </label>
            ))}
          </div>
          {category && (category.sold > 0 || (category.pending ?? 0) > 0) && (
            <p className="text-xs text-muted-foreground">{t("modeLocked")}</p>
          )}
        </fieldset>
        <div>
          <label htmlFor="cat-benefits" className={labelCls}>
            {t("benefits")}
          </label>
          <textarea id="cat-benefits" rows={2} className={inputCls} value={d.benefits} onChange={set("benefits")} maxLength={1000} />
        </div>
        <fieldset className="space-y-2">
          <legend className={labelCls}>{t("period")}</legend>
          <p className="text-xs text-muted-foreground">{t("periodHint")}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="datetime-local"
              aria-label={t("periodStart")}
              className={`${inputCls} font-mono`}
              value={d.start}
              onChange={set("start")}
            />
            <input type="datetime-local" aria-label={t("periodEnd")} className={`${inputCls} font-mono`} value={d.end} onChange={set("end")} />
          </div>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={d.active} onChange={set("active")} className="h-4 w-4 accent-[var(--primary)]" />
          {t("activeCheckbox")}
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className={btn.outline} onClick={() => ref.current?.close()}>
            {t("cancel")}
          </button>
          <button type="submit" disabled={saving} className={btn.primary}>
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
