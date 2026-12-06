"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { MousePointerClick, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { bsGet, bsPut } from "@/lib/backstage-session";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { btn, labelCls } from "@/components/admin/admin-ui";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";
import { VenueMap2D } from "@/components/venue/venue-map-2d";
import { tokenVar } from "@/components/venue/venue-panels";
import { buildSections, type VenueTemplate } from "@/lib/venue/layout";
import { categoryToken } from "@/lib/venue/colors";
import { sectionSeatCount } from "@/lib/venue/seats";

type Mapping = { template_key: string | null; sections: { key: string; category_id: number }[] };

/**
 * Venue event (backstage): pilih template, lalu petakan section ke kategori tiket.
 * Klik section di peta (bisa banyak) lalu pilih kategori, atau ubah per section di daftar. Simpan = PUT sekali.
 */
export default function EventVenuePage() {
  const t = useTranslations("Backstage.venue");
  const { ready } = useBackstageSession();
  const { event } = useWorkspaceEvent();
  const templates = useApiResource(ready ? "bs-venue-templates" : null, () => bsGet<VenueTemplate[]>("/backstage/venue-templates"));
  const mapping = useApiResource(ready ? `bs-venue-${event.id}` : null, () => bsGet<Mapping>(`/backstage/events/${event.id}/venue`));

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("hint")}</p>
      </div>
      <AsyncContent resource={templates}>
        {(list) => (
          <AsyncContent resource={mapping}>
            {(saved) => <VenueEditor key={JSON.stringify(saved)} templates={list} saved={saved} onSaved={mapping.reload} />}
          </AsyncContent>
        )}
      </AsyncContent>
    </section>
  );
}

function VenueEditor({ templates, saved, onSaved }: { templates: VenueTemplate[]; saved: Mapping; onSaved: () => void }) {
  const t = useTranslations("Backstage.venue");
  const backstageError = useAdminError();
  const { event } = useWorkspaceEvent();
  const categories = event.ticket_categories;
  const [templateKey, setTemplateKey] = useState<string | null>(saved.template_key);
  const [map, setMap] = useState<Map<string, number>>(() => new Map(saved.sections.map((s) => [s.key, s.category_id])));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const template = templates.find((x) => x.key === templateKey) ?? null;
  const sections = useMemo(() => (template ? buildSections(template.layout) : []), [template]);
  // urutan warna sama dengan halaman pelanggan: kategori aktif dulu (pelanggan hanya menerima yang aktif), lalu nonaktif
  const tokenOf = useMemo(
    () => new Map([...categories.filter((c) => c.is_active), ...categories.filter((c) => !c.is_active)].map((c, i) => [c.id, categoryToken(i)])),
    [categories],
  );
  const groups = useMemo(() => {
    const g = new Map<string, string[]>();
    for (const s of sections) {
      const label = s.kind === "tier" ? s.tierLabel : t("floorGroup");
      g.set(label, [...(g.get(label) ?? []), s.key]);
    }
    return [...g.entries()];
  }, [sections, t]);

  const payload = (): Mapping => ({
    template_key: templateKey,
    sections: templateKey
      ? sections.flatMap((s) => (map.has(s.key) ? [{ key: s.key, category_id: map.get(s.key)! }] : []))
      : [],
  });
  const dirty = JSON.stringify(payload()) !== JSON.stringify({ ...saved, sections: [...saved.sections].sort((a, b) => order(a.key) - order(b.key)) });
  function order(key: string) {
    const i = sections.findIndex((s) => s.key === key);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  }

  const changeTemplate = (key: string) => {
    const next = key || null;
    if (next !== templateKey && map.size > 0 && !window.confirm(t("confirmTemplate"))) return;
    setTemplateKey(next);
    setMap(new Map());
    setPicked(new Set());
  };
  const toggle = (key: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  const assign = (keys: Iterable<string>, categoryId: number | null) =>
    setMap((m) => {
      const n = new Map(m);
      for (const k of keys) {
        if (categoryId === null) n.delete(k);
        else n.set(k, categoryId);
      }
      return n;
    });

  async function save() {
    setSaving(true);
    try {
      await bsPut(`/backstage/events/${event.id}/venue`, payload());
      toast.success(t("saved"));
      onSaved();
    } catch (err) {
      toast.error(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  const unmapped = sections.filter((s) => !map.has(s.key)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-background p-4">
        <label className="block w-full sm:w-auto sm:min-w-64">
          <span className={labelCls}>{t("template")}</span>
          <select
            value={templateKey ?? ""}
            onChange={(e) => changeTemplate(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
          >
            <option value="">{t("noTemplate")}</option>
            {templates.map((x) => (
              <option key={x.key} value={x.key}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        {template && (
          <p className="text-sm text-muted-foreground">
            {t("summary", { total: sections.length, mapped: sections.length - unmapped, unmapped })}
          </p>
        )}
      </div>

      {!template ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">{t("noTemplateHint")}</p>
      ) : categories.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
          {t("noCategories")}{" "}
          <Link href={`/backstage/events/${event.id}/tickets`} className="font-semibold text-primary hover:underline">
            {t("addCategory")}
          </Link>
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="space-y-3 xl:col-span-7">
            <div className="rounded-xl bg-stage p-3">
              <VenueMap2D
                layout={template.layout}
                showLabels
                selected={picked}
                onSelect={toggle}
                ariaLabel={t("mapLabel")}
                paint={(k) => {
                  const c = map.get(k);
                  return c === undefined
                    ? { fill: "var(--muted-foreground)", opacity: 0.25 }
                    : { fill: tokenVar(tokenOf.get(c) ?? null), opacity: 0.9 };
                }}
              />
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={t("legend")}>
              {categories.map((c) => (
                <li key={c.id} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: tokenVar(tokenOf.get(c.id) ?? null) }} />
                  {c.name}
                  {c.selection_mode === "seat" && template && (
                    <span className="font-mono text-info">
                      · {t("seatCount", {
                        count: [...map].reduce((n, [key, cat]) => (cat === c.id ? n + sectionSeatCount(template.layout, key) : n), 0),
                      })}
                    </span>
                  )}
                  {!c.is_active && <span className="text-warning">({t("inactive")})</span>}
                </li>
              ))}
              <li className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-muted-foreground/30" />
                {t("unmapped")}
              </li>
            </ul>
          </div>

          <div className="space-y-3 xl:col-span-5">
            <div className="rounded-xl border border-border bg-background p-4">
              {picked.size === 0 ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <MousePointerClick className="h-4 w-4 shrink-0" />
                  {t("pickHint")}
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">{t("picked", { count: picked.size })}</p>
                    <button type="button" className={btn.ghost} onClick={() => setPicked(new Set())} aria-label={t("clearPick")}>
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="truncate font-mono text-xs text-muted-foreground">{[...picked].join(", ")}</p>
                  <select
                    aria-label={t("assignTo")}
                    defaultValue=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      assign(picked, e.target.value === "none" ? null : Number(e.target.value));
                      setPicked(new Set());
                      e.target.value = "";
                    }}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  >
                    <option value="" disabled>
                      {t("assignTo")}
                    </option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                    <option value="none">{t("unmapped")}</option>
                  </select>
                </div>
              )}
            </div>

            <div className="max-h-[28rem] space-y-3 overflow-y-auto rounded-xl border border-border bg-background p-4">
              {groups.map(([label, keys]) => (
                <div key={label}>
                  <p className={labelCls}>{label}</p>
                  <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                    {keys.map((k) => (
                      <li key={k} className={cn("flex items-center gap-2 rounded-lg px-2 py-1", picked.has(k) && "bg-surface")}>
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ background: map.has(k) ? tokenVar(tokenOf.get(map.get(k)!) ?? null) : "var(--border)" }}
                        />
                        <span className="w-12 shrink-0 font-mono text-xs font-semibold text-foreground">{k}</span>
                        <select
                          aria-label={t("sectionCategory", { key: k })}
                          value={map.get(k) ?? ""}
                          onChange={(e) => assign([k], e.target.value ? Number(e.target.value) : null)}
                          className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground"
                        >
                          <option value="">{t("unmapped")}</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {template && (
          <Link href={`/concerts/${event.id}/venue`} target="_blank" className={btn.outline}>
            {t("openPublic")}
          </Link>
        )}
        {dirty && <span className="font-mono text-[11px] uppercase tracking-widest text-warning">{t("unsaved")}</span>}
        <button type="button" className={btn.primary} disabled={!dirty || saving} onClick={save}>
          {saving ? t("saving") : t("save")}
        </button>
      </div>
    </div>
  );
}
