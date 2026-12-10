"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin,
  MonitorSmartphone,
  Search,
  SearchX,
  Shapes,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { categoriesOf, matchesCategory, resolveCategorySlug, type EventCategorySlug } from "@/lib/event-categories";
import {
  DATE_PRESETS,
  MODES,
  ONLINE_LOC,
  PRICES,
  SORTS,
  applyFilters,
  citiesOf,
  creatorsOf,
  readFilters,
  type DatePreset,
} from "@/lib/event-search";
import Navbar from "@/components/landing/navbar";
import Footer from "@/components/landing/footer";
import { CategoryTabs } from "@/components/concerts/search/category-tabs";
import { FilterDropdown, FilterOption } from "@/components/concerts/search/filter-dropdown";
import { MonthCalendar } from "@/components/concerts/search/month-calendar";
import { SearchEventCard } from "@/components/concerts/search/search-event-card";
import { CreatorGrid } from "@/components/concerts/search/creator-grid";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { ErrorState } from "@/components/states/async-states";
import { cn } from "@/lib/utils";
import type { Concert } from "@/types/type";
import { EVENT_TYPES, eventTypeTone } from "@/lib/event-types";

function extractConcerts(data: unknown): Concert[] {
  if (Array.isArray(data)) return data as Concert[];
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (Array.isArray(d.concerts)) return d.concerts as Concert[];
    if (Array.isArray(d.data)) return d.data as Concert[];
    if (Array.isArray(d.events)) return d.events as Concert[];
    if (d.concerts && typeof d.concerts === "object" && Array.isArray((d.concerts as Record<string, unknown>).data)) {
      return (d.concerts as Record<string, unknown>).data as Concert[];
    }
  }
  return [];
}

// nama negara dari Intl sesuai bahasa aktif (id: "Korea Selatan", en: "South Korea")
const countryName = (code: string, locale: string) => {
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};

const COUNTRY_KEYWORDS: Record<string, string[]> = {
  id: ["jakarta", "bandung", "tangerang", "bogor", "surabaya", "yogyakarta", "bali", "medan", "semarang", "indonesia", "ice bsd", "jiexpo", "kemayoran", "senayan", "gbk", "bengkel"],
  sg: ["singapore"],
  my: ["kuala lumpur", "bukit jalil", "malaysia", "selangor"],
  th: ["bangkok", "rajamangala", "thailand"],
  kr: ["seoul", "gocheok", "korea", "incheon", "busan"],
};

function byCountry(c: Concert, country: string): boolean {
  const kws = COUNTRY_KEYWORDS[country];
  if (!kws) return true;
  const venue = (c.venue || "").toLowerCase();
  return kws.some((k) => venue.includes(k));
}

const fetchList = (path: string) => apiGet<unknown>(path).then(extractConcerts);

/** parameter URL yang dihapus saat bernilai default */
const DEFAULTS: Record<string, string> = { type: "all", format: "all", date: "all", price: "all", sort: "soonest" };

function ConcertsPageInner() {
  const t = useTranslations("ConcertsExplore");
  const tf = useTranslations("ConcertsExplore.filters");
  const tt = useTranslations("EventTypes");
  const locale = useLocale();
  const searchParams = useSearchParams();

  // URL = satu-satunya sumber state, jadi modal Category / pencarian di navbar langsung
  // mengubah daftar walau halaman ini sudah terbuka, dan tombol Back mengembalikan filter.
  const tab = searchParams.get("tab") === "creator" ? "creator" : "event";
  const selectedCat = resolveCategorySlug(searchParams.get("category"));
  const query = (searchParams.get("q") || "").trim();
  const country = searchParams.get("country") || "";
  const f = readFilters(searchParams);

  const update = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "" || DEFAULTS[k] === v) params.delete(k);
      else params.set(k, v);
    }
    const qs = params.toString();
    // History API asli: sinkron dengan useSearchParams tanpa render ulang di server
    window.history.pushState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
  };

  // Backend mencari teks (judul/artis); kategori & filter lain dihitung di klien dari data yang sama.
  const listPath = tab === "event" && query ? `/concerts?q=${encodeURIComponent(query)}` : "/concerts";
  const listRes = useApiResource(listPath, () => fetchList(listPath));
  const all = listRes.data ?? [];

  const byCountryList = country ? all.filter((c) => byCountry(c, country)) : all;
  const base = selectedCat ? byCountryList.filter((c) => matchesCategory(c, selectedCat)) : byCountryList;
  const concerts = applyFilters(base, f);
  const cities = citiesOf(base);
  const creators = creatorsOf(all, (c) => [...categoriesOf(c)]);
  const creatorName = f.creator ? creators.find((c) => c.id === f.creator)?.name ?? all.find((c) => Number(c.organizer_id) === f.creator)?.organizer_name : null;

  const filtersActive =
    !!selectedCat || !!query || !!country || !!f.creator || f.type !== "all" || f.format !== "all" || !!f.loc || f.date !== "all" || f.price !== "all";
  const resetAll = () =>
    update({ category: null, q: null, country: null, creator: null, type: null, format: null, loc: null, date: null, day: null, price: null });

  const dateLabel =
    f.date === "pick" && f.day
      ? new Date(`${f.day}T00:00:00`).toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric" })
      : tf(`date.${f.date}`);

  const formatFilter = (
    <FilterDropdown icon={MonitorSmartphone} label={tf(`format.${f.format}`)} active={f.format !== "all"}>
      {(close) =>
        MODES.map((m) => (
          <FilterOption key={m} selected={f.format === m} onSelect={() => { update({ format: m }); close(); }}>
            {tf(`format.${m}`)}
          </FilterOption>
        ))
      }
    </FilterDropdown>
  );

  // Semua Tipe ala LOKET: daftar tipe event dengan ikon kecil di kiri, titik di kanan untuk yang terpilih
  const typeFilter = (
    <FilterDropdown icon={Shapes} label={f.type === "all" ? tf("type.all") : tt(`names.${f.type}`)} active={f.type !== "all"} width={240}>
      {(close) => (
        <>
          <FilterOption selected={f.type === "all"} onSelect={() => { update({ type: null }); close(); }} icon={<TypeIcon icon={Shapes} tone="bg-info-subtle text-info" />}>
            {tf("type.all")}
          </FilterOption>
          {EVENT_TYPES.map((ty, i) => (
            <FilterOption
              key={ty.slug}
              selected={f.type === ty.slug}
              onSelect={() => { update({ type: ty.slug }); close(); }}
              icon={<TypeIcon icon={ty.icon} tone={eventTypeTone(i)} />}
            >
              {tt(`names.${ty.slug}`)}
            </FilterOption>
          ))}
        </>
      )}
    </FilterDropdown>
  );

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Judul kiri + tab Event / Event Creator kanan */}
        <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {tab === "creator" ? t("creatorTitle") : t("title")}
          </h1>
          <div role="tablist" aria-label={t("tabsLabel")} className="inline-flex shrink-0 self-start rounded-xl bg-muted p-1 sm:self-auto">
            {(["event", "creator"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => update({ tab: k === "creator" ? "creator" : null })}
                className={cn(
                  "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
                  tab === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
        </div>

        {tab === "event" ? (
          <>
            <div className="mt-6">
              <CategoryTabs selected={selectedCat} onSelect={(slug: EventCategorySlug | null) => update({ category: slug })} />
            </div>

            {/* Filter bar: satu baris; Urutkan di kanan. Di layar kecil bisa digeser horizontal. */}
            <div className="scrollbar-hide -mx-4 mt-5 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
              {typeFilter}
              {formatFilter}
              <FilterDropdown
                icon={MapPin}
                label={f.loc === ONLINE_LOC ? tf("location.online") : f.loc || tf("location.all")}
                active={!!f.loc}
                width={240}
              >
                {(close) => <LocationMenu value={f.loc} cities={cities} onPick={(loc) => { update({ loc }); close(); }} />}
              </FilterDropdown>
              <FilterDropdown icon={CalendarDays} label={dateLabel} active={f.date !== "all"} width={304}>
                {(close) => (
                  <DateMenu
                    value={f.date}
                    day={f.day}
                    onPreset={(d) => {
                      update({ date: d, day: null });
                      close();
                    }}
                    onPick={(day) => {
                      update({ date: "pick", day });
                      close();
                    }}
                  />
                )}
              </FilterDropdown>
              <FilterDropdown icon={Wallet} label={tf(`price.${f.price}`)} active={f.price !== "all"}>
                {(close) =>
                  PRICES.map((p) => (
                    <FilterOption key={p} selected={f.price === p} onSelect={() => { update({ price: p }); close(); }}>
                      {tf(`price.${p}`)}
                    </FilterOption>
                  ))
                }
              </FilterDropdown>
              <div className="ml-auto shrink-0 pl-2">
                <FilterDropdown icon={ArrowUpDown} label={tf(`sort.${f.sort}`)} active={false} align="right">
                  {(close) =>
                    SORTS.map((s) => (
                      <FilterOption key={s} selected={f.sort === s} onSelect={() => { update({ sort: s }); close(); }}>
                        {tf(`sort.${s}`)}
                      </FilterOption>
                    ))
                  }
                </FilterDropdown>
              </div>
            </div>

            {/* Filter aktif dari navbar / halaman creator, dan jumlah hasil */}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {!listRes.loading && !listRes.error && (
                <p className="mr-2 text-sm text-muted-foreground">{t("results", { count: concerts.length })}</p>
              )}
              {query && (
                <ActiveChip label={t("searchResult", { q: query })} clearLabel={t("clearSearch")} onClear={() => update({ q: null })} />
              )}
              {country && (
                <ActiveChip label={t("countryChip", { country: countryName(country, locale) })} clearLabel={t("clearCountry")} onClear={() => update({ country: null })} />
              )}
              {f.creator && creatorName && (
                <ActiveChip label={t("creatorChip", { name: creatorName })} clearLabel={t("clearCreator")} onClear={() => update({ creator: null })} />
              )}
              {filtersActive && (
                <button type="button" onClick={resetAll} className="text-sm font-semibold text-info hover:underline">
                  {t("resetFilters")}
                </button>
              )}
            </div>

            <div className="mt-5">
              {listRes.loading ? (
                <CardSkeletons />
              ) : listRes.error ? (
                <ErrorState error={listRes.error} onRetry={listRes.reload} />
              ) : concerts.length === 0 ? (
                <EmptyState
                  title={t("emptyTitle")}
                  body={t("emptyBody")}
                  action={filtersActive ? { label: t("resetFilters"), onClick: resetAll } : undefined}
                />
              ) : (
                <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {concerts.map((c) => (
                    <SearchEventCard key={c.id} concert={c} />
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="mt-8">
            {listRes.loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex animate-pulse flex-col items-center rounded-2xl border border-border bg-background p-6">
                    <div className="size-20 rounded-full bg-border" />
                    <div className="mt-4 h-4 w-2/3 rounded bg-border" />
                    <div className="mt-2 h-3 w-3/4 rounded bg-border" />
                    <div className="mt-4 h-6 w-20 rounded-full bg-border" />
                  </div>
                ))}
              </div>
            ) : listRes.error ? (
              <ErrorState error={listRes.error} onRetry={listRes.reload} />
            ) : creators.length === 0 ? (
              <EmptyState icon={Users} title={t("creators.emptyTitle")} body={t("creators.emptyBody")} />
            ) : (
              <CreatorGrid creators={creators} />
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

/** Isi dropdown tanggal: daftar preset; "Pilih Tanggal" berganti ke kalender di popup yang sama. */
function DateMenu({
  value,
  day,
  onPreset,
  onPick,
}: {
  value: DatePreset;
  day: string;
  onPreset: (d: DatePreset) => void;
  onPick: (day: string) => void;
}) {
  const tf = useTranslations("ConcertsExplore.filters");
  const [calendar, setCalendar] = useState(value === "pick");
  if (calendar)
    return (
      <div>
        <button
          type="button"
          onClick={() => setCalendar(false)}
          className="flex items-center gap-1.5 rounded-xl px-2 py-2 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <ChevronLeft className="size-4" aria-hidden />
          {tf("date.pick")}
        </button>
        <MonthCalendar value={value === "pick" ? day : ""} onPick={onPick} />
      </div>
    );
  return (
    <>
      {DATE_PRESETS.filter((d) => d !== "pick").map((d) => (
        <FilterOption key={d} selected={value === d} onSelect={() => onPreset(d)}>
          {tf(`date.${d}`)}
        </FilterOption>
      ))}
      <div className="mt-1 border-t border-border pt-1">
        <button
          type="button"
          onClick={() => setCalendar(true)}
          aria-pressed={value === "pick"}
          className={cn(
            "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted",
            value === "pick" ? "font-semibold text-info" : "text-foreground"
          )}
        >
          {tf("date.pick")}
          {value === "pick" ? <span className="size-2 rounded-full bg-info" aria-hidden /> : <ChevronRight className="size-4 text-muted-foreground" aria-hidden />}
        </button>
      </div>
    </>
  );
}

function ActiveChip({ label, clearLabel, onClear }: { label: string; clearLabel: string; onClear: () => void }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-info-subtle py-1.5 pl-4 pr-1.5 text-xs font-bold text-info">
      {label}
      <button
        type="button"
        onClick={onClear}
        aria-label={clearLabel}
        className="flex size-5 items-center justify-center rounded-full hover:bg-info/15"
      >
        <X className="size-3" aria-hidden />
      </button>
    </span>
  );
}

function EmptyState({
  icon: Icon = SearchX,
  title,
  body,
  action,
}: {
  icon?: typeof SearchX;
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-background px-6 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-info-subtle text-info">
        <Icon className="size-7" aria-hidden />
      </span>
      <h3 className="mt-4 text-lg font-bold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="mt-5 rounded-full bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground transition-[filter] hover:brightness-110"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

function CardSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-[2.26/1] w-full rounded-lg bg-border" />
          <div className="mt-3 space-y-2">
            <div className="h-4 w-3/4 rounded bg-border" />
            <div className="h-3 w-1/2 rounded bg-border" />
            <div className="h-3 w-2/3 rounded bg-border" />
            <div className="border-t border-dashed border-border pt-3">
              <div className="h-3 w-28 rounded bg-border" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ConcertsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <ConcertsPageInner />
    </Suspense>
  );
}

/** Ikon tipe event di kotak kecil berwarna (pengganti gambar ikon LOKET). */
function TypeIcon({ icon: Icon, tone }: { icon: typeof Shapes; tone: string }) {
  return (
    <span aria-hidden className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", tone)}>
      <Icon className="size-3.5" />
    </span>
  );
}

/**
 * Isi dropdown lokasi ala LOKET: kotak "Cari kota" di atas, lalu Semua Lokasi, Event Online, dan kota-kota
 * (dari venue event yang tampil), masing-masing dengan ikon pin. Pencarian menyaring daftar kota saja.
 */
function LocationMenu({ value, cities, onPick }: { value: string; cities: string[]; onPick: (loc: string | null) => void }) {
  const tf = useTranslations("ConcertsExplore.filters");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle ? cities.filter((c) => c.toLowerCase().includes(needle)) : cities;
  const pin = <MapPin className="size-4 shrink-0 text-info" aria-hidden />;
  return (
    <>
      <label className="sticky -top-2 z-10 -mx-2 -mt-2 mb-1 block bg-background px-2 pb-1 pt-2">
        <span className="sr-only">{tf("location.search")}</span>
        <span className="flex h-9 items-center gap-2 rounded-lg border border-border px-2.5 focus-within:border-info">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tf("location.search")}
            className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </span>
      </label>
      {!needle && (
        <>
          <FilterOption selected={!value} onSelect={() => onPick(null)} icon={pin}>
            {tf("location.all")}
          </FilterOption>
          <FilterOption selected={value === ONLINE_LOC} onSelect={() => onPick(ONLINE_LOC)} icon={<Globe className="size-4 shrink-0 text-info" aria-hidden />}>
            {tf("location.online")}
          </FilterOption>
        </>
      )}
      {shown.map((city) => (
        <FilterOption key={city} selected={value.toLowerCase() === city.toLowerCase()} onSelect={() => onPick(city)} icon={pin}>
          {city}
        </FilterOption>
      ))}
      {shown.length === 0 && (
        <p className="px-3 py-2.5 text-sm text-muted-foreground">{needle ? tf("location.noMatch") : tf("location.empty")}</p>
      )}
    </>
  );
}
