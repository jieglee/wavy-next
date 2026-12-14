"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { EVENT_TYPES, isEventType } from "@/lib/event-types";
import toast from "react-hot-toast";
import { CalendarClock, Info, Ticket } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { bsGet, bsPost, bsPut } from "@/lib/backstage-session";
import { fromWibInput, toWibInput, type StudioArtist, type StudioEvent } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import ConcertCard from "@/components/concerts/concert-card";
import EventCard from "@/components/concerts/event-card";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { ImageField } from "@/components/backstage/image-field";
import { useOrganizerFilter, useOrganizerOptions } from "@/components/backstage/organizer-filter";

type Tab = "general" | "schedule" | "sales";
type FormState = {
  organizer_id: string;
  title: string;
  artist_id: string;
  category: string;
  event_type: string;
  venue: string;
  date: string;
  end_date: string;
  poster_url: string;
  banner_url: string;
  sales_start_at: string;
  sales_end_at: string;
};
type FieldKey = keyof FormState;

// field -> tab tempat field itu berada (untuk pindah ke tab yang berisi error)
const FIELDS_BY_TAB: Record<Tab, FieldKey[]> = {
  general: ["organizer_id", "title", "artist_id", "category", "event_type", "poster_url", "banner_url"],
  schedule: ["venue", "date", "end_date"],
  sales: ["sales_start_at", "sales_end_at"],
};
const TAB_OF = Object.fromEntries(
  (Object.entries(FIELDS_BY_TAB) as [Tab, FieldKey[]][]).flatMap(([tab, fields]) => fields.map((f) => [f, tab]))
) as Record<FieldKey, Tab>;

const fromEvent = (ev: StudioEvent | undefined, organizerId?: number): FormState => ({
  organizer_id: ev ? String(ev.organizer_id) : organizerId ? String(organizerId) : "",
  title: ev?.title ?? "",
  artist_id: ev?.artist_id ? String(ev.artist_id) : "",
  category: ev?.category ?? "",
  event_type: ev?.event_type && isEventType(ev.event_type) ? ev.event_type : "lainnya",
  venue: ev?.venue ?? "",
  date: toWibInput(ev?.date),
  end_date: toWibInput(ev?.end_date),
  poster_url: ev?.poster_url ?? "",
  banner_url: ev?.banner_url ?? "",
  sales_start_at: toWibInput(ev?.sales_start_at),
  sales_end_at: toWibInput(ev?.sales_end_at),
});

const CATEGORY_SUGGESTIONS = ["Musik", "Festival", "Konser", "Jazz", "K-Pop", "Rock", "Pop", "EDM", "Komedi"];

/**
 * Buat/edit event (PLAN-v3 §5): tab Informasi umum / Jadwal & lokasi / Penjualan, pratinjau kartu sticky.
 * Setelah dibuat langsung ke Kategori tiket dengan ajakan "Tambah kategori tiket".
 * Deskripsi, galeri, S&K, line up diisi di ruang kerja event.
 */
export function EventForm({ event, onSaved }: { event?: StudioEvent & { description?: string }; onSaved?: () => void }) {
  const t = useTranslations("Backstage.eventForm");
  const tt = useTranslations("EventTypes");
  const router = useRouter();
  const backstageError = useAdminError();
  const { ready, isAdmin } = useBackstageSession();
  const filter = useOrganizerFilter();
  const [tab, setTab] = useState<Tab>("general");
  const [form, setForm] = useState<FormState>(() => fromEvent(event, filter.organizerId));
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // admin memilih EO pemilik dulu (default Wavy Official); artis yang bisa dipilih = artis EO itu (keputusan §11 A)
  const organizers = useOrganizerOptions(ready && isAdmin && !event);
  const official = organizers.data?.find((o) => o.is_official);
  const ownerId = event ? event.organizer_id : isAdmin ? Number(form.organizer_id || official?.id || 0) : undefined;
  const artistsKey = !ready ? null : isAdmin ? (ownerId ? `bs-artists-${ownerId}` : null) : "bs-artists";
  const artists = useApiResource(artistsKey, () =>
    bsGet<StudioArtist[]>(isAdmin && ownerId ? `/backstage/artists?organizer_id=${ownerId}` : "/backstage/artists")
  );

  const set = (key: FieldKey) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value, ...(key === "organizer_id" ? { artist_id: "" } : {}) }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const onInput = (key: FieldKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(key)(e.target.value);

  function validate() {
    const out: Partial<Record<FieldKey, string>> = {};
    if (!form.title.trim()) out.title = t("errRequired");
    if (!form.artist_id) out.artist_id = t("errArtist");
    if (!form.category.trim()) out.category = t("errRequired");
    if (!form.venue.trim()) out.venue = t("errRequired");
    if (!form.date) out.date = t("errRequired");
    if (form.date && form.end_date && form.end_date <= form.date) out.end_date = t("errEndBeforeStart");
    if (form.sales_start_at && form.sales_end_at && form.sales_end_at <= form.sales_start_at) out.sales_end_at = t("errSalesOrder");
    if (form.date && form.sales_end_at && form.sales_end_at > form.date) out.sales_end_at = t("errSalesAfterEvent");
    if (form.date && form.sales_start_at && form.sales_start_at >= form.date) out.sales_start_at = t("errSalesStartAfterEvent");
    return out;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    setFormError(null);
    const first = (Object.keys(TAB_OF) as FieldKey[]).find((k) => v[k]);
    if (first) {
      setTab(TAB_OF[first]);
      return;
    }
    setSubmitting(true);
    const payload = {
      ...(isAdmin && !event && form.organizer_id ? { organizer_id: Number(form.organizer_id) } : {}),
      title: form.title.trim(),
      artist_id: Number(form.artist_id),
      category: form.category.trim(),
      event_type: form.event_type,
      venue: form.venue.trim(),
      date: fromWibInput(form.date),
      end_date: fromWibInput(form.end_date),
      poster_url: form.poster_url.trim(),
      banner_url: form.banner_url.trim(),
      description: event?.description ?? "",
      sales_start_at: fromWibInput(form.sales_start_at),
      sales_end_at: fromWibInput(form.sales_end_at),
    };
    try {
      if (event) {
        await bsPut<StudioEvent>(`/backstage/events/${event.id}`, payload);
        toast.success(t("updated"));
        onSaved?.();
      } else {
        const created = await bsPost<StudioEvent>("/backstage/events", payload);
        toast.success(t("created"));
        router.push(`/backstage/events/${created.id}/tickets?created=1`);
      }
    } catch (err) {
      const field = err instanceof ApiError && typeof err.details.field === "string" ? (err.details.field as FieldKey) : null;
      if (field && field in TAB_OF) {
        setErrors({ [field]: err instanceof ApiError ? err.message : "" });
        setTab(TAB_OF[field]);
      }
      setFormError(backstageError(err));
    } finally {
      setSubmitting(false);
    }
  }

  const artistName = artists.data?.find((a) => String(a.id) === form.artist_id)?.name ?? "";
  const tabs: { key: Tab; icon: typeof Info }[] = [
    { key: "general", icon: Info },
    { key: "schedule", icon: CalendarClock },
    { key: "sales", icon: Ticket },
  ];
  const tabHasError = (k: Tab) => (Object.keys(errors) as FieldKey[]).some((f) => errors[f] && TAB_OF[f] === k);

  return (
    <form onSubmit={onSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="min-w-0 space-y-4 lg:col-span-8">
        <div role="tablist" aria-label={t("tabsLabel")} className="scrollbar-hide -mx-1 flex gap-1 overflow-x-auto px-1">
          {tabs.map(({ key, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              id={`ev-tab-${key}`}
              aria-selected={tab === key}
              aria-controls={`ev-panel-${key}`}
              onClick={() => setTab(key)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
                tab === key ? "border-foreground bg-foreground text-background" : "border-border bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {t(`tab.${key}`)}
              {tabHasError(key) && <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-label={t("tabHasError")} />}
            </button>
          ))}
        </div>

        <section
          role="tabpanel"
          id={`ev-panel-${tab}`}
          aria-labelledby={`ev-tab-${tab}`}
          className="space-y-5 rounded-xl border border-border bg-background p-4 sm:p-6"
        >
          {tab === "general" && (
            <>
              {isAdmin && !event && (
                <Field label={t("organizer")} htmlFor="ev-org" hint={t("organizerHint")} error={errors.organizer_id}>
                  <select id="ev-org" className={inputCls} value={form.organizer_id} onChange={onInput("organizer_id")} disabled={organizers.loading}>
                    <option value="">{official ? official.name : t("organizerDefault")}</option>
                    {organizers.data
                      ?.filter((o) => !o.is_official)
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
              {event?.organizer_name && isAdmin && (
                <div>
                  <p className={labelCls}>{t("organizer")}</p>
                  <p className="text-sm text-foreground">{event.organizer_name}</p>
                </div>
              )}
              <Field label={t("title")} htmlFor="ev-title" error={errors.title}>
                <input id="ev-title" className={inputCls} value={form.title} onChange={onInput("title")} maxLength={200} />
              </Field>
              <Field label={t("artist")} htmlFor="ev-artist" hint={t("artistHint")} error={errors.artist_id}>
                {artists.loading ? (
                  <LoadingState rows={1} className="space-y-0" />
                ) : artists.error !== undefined ? (
                  <ErrorState error={artists.error} onRetry={artists.reload} className="py-4" />
                ) : artists.data && artists.data.length > 0 ? (
                  <select id="ev-artist" className={inputCls} value={form.artist_id} onChange={onInput("artist_id")}>
                    <option value="">{t("artistPlaceholder")}</option>
                    {artists.data.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                    {t("noArtist")}{" "}
                    <Link href="/backstage/artists" className="font-semibold text-primary hover:underline">
                      {t("addArtist")}
                    </Link>
                  </p>
                )}
              </Field>
              <Field label={t("category")} htmlFor="ev-category" error={errors.category}>
                <input id="ev-category" list="ev-category-list" className={inputCls} value={form.category} onChange={onInput("category")} maxLength={80} />
                <datalist id="ev-category-list">
                  {CATEGORY_SUGGESTIONS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
              <Field label={tt("label")} htmlFor="ev-type" error={errors.event_type}>
                <select id="ev-type" className={inputCls} value={form.event_type} onChange={onInput("event_type")}>
                  {EVENT_TYPES.map((ty) => (
                    <option key={ty.slug} value={ty.slug}>
                      {tt(`names.${ty.slug}`)}
                    </option>
                  ))}
                </select>
              </Field>
              <ImageField
                label={t("banner")}
                hint={t("bannerHint")}
                value={form.banner_url}
                onChange={set("banner_url")}
                kind="banner"
                expect="landscape"
              />
              <ImageField
                label={t("poster")}
                hint={t("posterHint")}
                value={form.poster_url}
                onChange={set("poster_url")}
                kind="poster"
                expect="portrait"
                fitPreview
              />
              <p className="text-xs text-muted-foreground">{t("imageOptional")}</p>
            </>
          )}

          {tab === "schedule" && (
            <>
              <Field label={t("date")} htmlFor="ev-date" hint={t("dateHint")} error={errors.date}>
                <input id="ev-date" type="datetime-local" className={`${inputCls} font-mono`} value={form.date} onChange={onInput("date")} />
              </Field>
              <Field label={t("endDate")} htmlFor="ev-end-date" hint={t("endDateHint")} error={errors.end_date}>
                <input
                  id="ev-end-date"
                  type="datetime-local"
                  className={`${inputCls} font-mono`}
                  value={form.end_date}
                  min={form.date || undefined}
                  onChange={onInput("end_date")}
                />
              </Field>
              <Field label={t("venue")} htmlFor="ev-venue" hint={t("venueHint")} error={errors.venue}>
                <input id="ev-venue" className={inputCls} value={form.venue} onChange={onInput("venue")} maxLength={300} />
              </Field>
            </>
          )}

          {tab === "sales" && (
            <>
              <p className="rounded-lg bg-info-subtle px-3 py-2 text-xs leading-relaxed text-info">{t("salesInfo")}</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("salesStart")} htmlFor="ev-sales-start" hint={t("salesOptional")} error={errors.sales_start_at}>
                  <input
                    id="ev-sales-start"
                    type="datetime-local"
                    className={`${inputCls} font-mono`}
                    value={form.sales_start_at}
                    onChange={onInput("sales_start_at")}
                  />
                </Field>
                <Field label={t("salesEnd")} htmlFor="ev-sales-end" hint={t("salesOptional")} error={errors.sales_end_at}>
                  <input id="ev-sales-end" type="datetime-local" className={`${inputCls} font-mono`} value={form.sales_end_at} onChange={onInput("sales_end_at")} />
                </Field>
              </div>
            </>
          )}
        </section>

        {formError && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div className="flex gap-2">
            {tab !== "general" && (
              <button type="button" className={btn.outline} onClick={() => setTab(tab === "sales" ? "schedule" : "general")}>
                {t("prev")}
              </button>
            )}
            {tab !== "sales" && (
              <button type="button" className={btn.outline} onClick={() => setTab(tab === "general" ? "schedule" : "sales")}>
                {t("next")}
              </button>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            {!event && (
              <Link href="/backstage/events" className={btn.outline}>
                {t("cancel")}
              </Link>
            )}
            <button type="submit" disabled={submitting} className={btn.primary}>
              {submitting ? t("saving") : event ? t("save") : t("createDraft")}
            </button>
          </div>
        </div>
      </div>

      <aside className="lg:col-span-4">
        <div className="lg:sticky lg:top-6">
          <p className={labelCls}>{t("preview")}</p>
          <p className="mb-1.5 text-xs text-muted-foreground">{t("previewLandscape")}</p>
          <div className="pointer-events-none rounded-xl border border-border bg-background p-4" aria-hidden>
            <EventCard
              concert={{
                id: event?.id ?? 0,
                title: form.title || t("previewTitle"),
                category: form.category,
                event_type: form.event_type,
                venue: form.venue || t("previewVenue"),
                date: form.date ? (fromWibInput(form.date) ?? "") : "",
                poster_url: form.poster_url.trim(),
                banner_url: form.banner_url.trim(),
                status: event?.status ?? "draft",
                artist_name: artistName,
                min_price: null,
                remaining: 0,
              }}
            />
          </div>
          <p className="mb-1.5 mt-4 text-xs text-muted-foreground">{t("previewPortrait")}</p>
          <div className="pointer-events-none rounded-xl border border-border bg-background p-4" aria-hidden>
            <ConcertCard
              id={event?.id ?? 0}
              title={form.title || t("previewTitle")}
              location={form.venue || t("previewVenue")}
              organizer={artistName || "—"}
              price={null}
              poster_url={form.poster_url.trim() || undefined}
              banner_url={form.banner_url.trim() || undefined}
              date={form.date ? fromWibInput(form.date) : null}
            />
          </div>
        </div>
      </aside>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={labelCls}>
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
