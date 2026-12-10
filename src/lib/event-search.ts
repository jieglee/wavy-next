import type { Concert } from "@/types/type";
import { EVENT_TYPE_SLUGS, type EventType } from "@/lib/event-types";

/**
 * Filter & urutan halaman pencarian event (/concerts), ala halaman cari LOKET.
 * Semua dihitung dari data GET /concerts yang sudah ada:
 * - online/offline: backend belum punya kolomnya, jadi event dianggap online bila venue/judul
 *   memuat kata seperti "online", "virtual", "live streaming", "zoom", "webinar".
 * - lokasi: kota = bagian terakhir venue setelah koma ("Hall Cempaka, Surabaya" → "Surabaya").
 * - tanggal: dibandingkan per hari kalender lokal.
 * - harga: min_price 0 = gratis, > 0 = berbayar.
 * - tipe: kolom event_type (migration 020); lokasi "online" = event online.
 */

export type Mode = "all" | "offline" | "online";
export type DatePreset = "all" | "today" | "tomorrow" | "this_week" | "next_week" | "weekend" | "this_month" | "pick";
export type PriceFilter = "all" | "free" | "paid";
export type SortKey = "soonest" | "price_asc" | "price_desc";

export const MODES: Mode[] = ["all", "offline", "online"];
export const DATE_PRESETS: DatePreset[] = ["all", "today", "tomorrow", "this_week", "next_week", "weekend", "this_month", "pick"];
export const PRICES: PriceFilter[] = ["all", "free", "paid"];
export const SORTS: SortKey[] = ["soonest", "price_asc", "price_desc"];

const pick = <T extends string>(list: readonly T[], v: string | null, fallback: T): T =>
  v && (list as readonly string[]).includes(v) ? (v as T) : fallback;

/** "all" atau slug tipe event (kolom events.event_type, migration 020) */
export type TypeFilter = "all" | EventType;
export const TYPES: TypeFilter[] = ["all", ...EVENT_TYPE_SLUGS];
/** nilai khusus filter lokasi untuk event online (seperti "Event Online" di LOKET) */
export const ONLINE_LOC = "online";

export type SearchFilters = {
  type: TypeFilter;
  format: Mode;
  loc: string;
  date: DatePreset;
  /** YYYY-MM-DD, hanya untuk date = "pick" */
  day: string;
  price: PriceFilter;
  sort: SortKey;
  creator: number | null;
};

export function readFilters(p: URLSearchParams): SearchFilters {
  const day = p.get("day") || "";
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
  const date = pick(DATE_PRESETS, p.get("date"), "all");
  const creator = Number(p.get("creator"));
  return {
    type: pick(TYPES, p.get("type"), "all"),
    format: pick(MODES, p.get("format"), "all"),
    loc: (p.get("loc") || "").trim(),
    date: date === "pick" && !validDay ? "all" : date,
    day: validDay,
    price: pick(PRICES, p.get("price"), "all"),
    sort: pick(SORTS, p.get("sort"), "soonest"),
    creator: Number.isInteger(creator) && creator > 0 ? creator : null,
  };
}

const ONLINE = /\b(online|virtual|daring|live ?stream(ing)?|streaming|zoom|google meet|youtube|webinar)\b/i;

export const isOnline = (c: Concert) => ONLINE.test(c.venue || "") || /\bwebinar\b/i.test(c.title || "");

export function cityOf(c: Concert): string {
  if (isOnline(c)) return "";
  const parts = (c.venue || "").split(",").map((s) => s.trim()).filter(Boolean);
  return parts.at(-1) ?? "";
}

export function citiesOf(list: Concert[]): string[] {
  const set = new Set(list.map(cityOf).filter(Boolean));
  return [...set].sort((a, b) => a.localeCompare(b, "id"));
}

export const priceOf = (c: Concert): number | null => {
  if (c.min_price === null || c.min_price === undefined || c.min_price === "") return null;
  const n = Number(c.min_price);
  return Number.isFinite(n) ? n : null;
};

export const isFree = (c: Concert) => priceOf(c) === 0;

// --- tanggal (hari kalender lokal) ---
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** rentang [awal, akhir] inklusif dalam YYYY-MM-DD; minggu = Senin–Minggu */
export function dateRange(preset: DatePreset, day: string, now = new Date()): [string, string] | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = (today.getDay() + 6) % 7; // 0 = Senin
  const sunday = addDays(today, 6 - dow);
  switch (preset) {
    case "today":
      return [ymd(today), ymd(today)];
    case "tomorrow":
      return [ymd(addDays(today, 1)), ymd(addDays(today, 1))];
    case "this_week":
      return [ymd(today), ymd(sunday)];
    case "next_week":
      return [ymd(addDays(sunday, 1)), ymd(addDays(sunday, 7))];
    case "weekend": {
      const saturday = addDays(sunday, -1);
      return [ymd(today > saturday ? today : saturday), ymd(sunday)];
    }
    case "this_month":
      return [ymd(today), ymd(new Date(today.getFullYear(), today.getMonth() + 1, 0))];
    case "pick":
      return day ? [day, day] : null;
    default:
      return null;
  }
}

const modeOk = (c: Concert, m: Mode) => m === "all" || (m === "online") === isOnline(c);

export function applyFilters(list: Concert[], f: SearchFilters, now = new Date()): Concert[] {
  const range = dateRange(f.date, f.day, now);
  const out = list.filter((c) => {
    if (f.type !== "all" && c.event_type !== f.type) return false;
    if (!modeOk(c, f.format)) return false;
    if (f.loc === ONLINE_LOC ? !isOnline(c) : f.loc && cityOf(c).toLowerCase() !== f.loc.toLowerCase()) return false;
    if (f.creator && Number(c.organizer_id) !== f.creator) return false;
    if (range) {
      const d = new Date(c.date);
      if (isNaN(d.getTime())) return false;
      const key = ymd(d);
      if (key < range[0] || key > range[1]) return false;
    }
    const p = priceOf(c);
    if (f.price === "free" && p !== 0) return false;
    if (f.price === "paid" && !(p !== null && p > 0)) return false;
    return true;
  });
  const time = (c: Concert) => new Date(c.date).getTime() || 0;
  return out.sort((a, b) => {
    if (f.sort === "soonest") return time(a) - time(b);
    const pa = priceOf(a);
    const pb = priceOf(b);
    // event tanpa harga selalu di akhir
    if (pa === null || pb === null) return pa === pb ? time(a) - time(b) : pa === null ? 1 : -1;
    return (f.sort === "price_asc" ? pa - pb : pb - pa) || time(a) - time(b);
  });
}

export type Creator = { id: number; slug: string | null; avatar: string; name: string; events: number; categories: string[]; cities: string[] };

/** daftar EO dari event yang tampil di GET /concerts (hanya EO aktif yang punya event publik) */
export function creatorsOf(list: Concert[], categoriesOf: (c: Concert) => string[]): Creator[] {
  const map = new Map<number, Creator & { catCount: Map<string, number> }>();
  for (const c of list) {
    const id = Number(c.organizer_id);
    if (!id || !c.organizer_name) continue;
    let e = map.get(id);
    if (!e) {
      e = { id, slug: c.organizer_slug ?? null, avatar: c.organizer_avatar ?? "", name: c.organizer_name, events: 0, categories: [], cities: [], catCount: new Map() };
      map.set(id, e);
    }
    e.events++;
    for (const cat of categoriesOf(c)) e.catCount.set(cat, (e.catCount.get(cat) ?? 0) + 1);
    const city = cityOf(c);
    if (city && !e.cities.includes(city)) e.cities.push(city);
  }
  return [...map.values()]
    .map(({ catCount, ...e }) => ({
      ...e,
      categories: [...catCount.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k),
    }))
    .sort((a, b) => b.events - a.events || a.name.localeCompare(b.name, "id"));
}
