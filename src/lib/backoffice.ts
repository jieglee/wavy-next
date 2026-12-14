// Tipe & helper portal admin (event, kategori, artis, order, scan, dashboard).
// Bentuk respons mengikuti backend wavy-backend src/modules/backoffice.
import type { SalesStatus } from "@/types/type";

export type EventStatus = "draft" | "published" | "closed";
/** status penjualan kategori: SalesStatus + "inactive" (toggle Aktif mati; disembunyikan dari pelanggan) */
export type CategorySalesStatus = SalesStatus | "inactive";
export type EventTab = "upcoming" | "ended" | "draft";

export interface StudioEvent {
  id: number;
  organizer_id: number;
  organizer_name?: string;
  artist_id: number;
  artist_name?: string | null;
  title: string;
  category: string;
  /** tipe event (migration 020), lib/event-types.ts */
  event_type?: string;
  venue: string;
  date: string;
  /** jam selesai opsional (migration 022); null = belum diisi */
  end_date?: string | null;
  poster_url: string;
  /** landscape (mis. 1920x1080); "" = tidak ada */
  banner_url?: string;
  description: string;
  status: EventStatus;
  sales_start_at: string | null;
  sales_end_at: string | null;
  sales_status?: SalesStatus;
  total_quota?: number;
  total_sold?: number;
  total_pending?: number;
  total_remaining?: number;
  category_count?: number;
  active_category_count?: number;
  checked_in?: number;
  image_count?: number;
  /** event dianggap selesai 24 jam setelah date */
  ended?: boolean;
  created_by?: number | null;
}

export interface StudioCategory {
  id: number;
  event_id: number;
  name: string;
  price: string | number;
  quota: number;
  sold: number;
  pending?: number;
  remaining?: number;
  benefits?: string;
  /** NULL = ikut periode event */
  sales_start_at: string | null;
  sales_end_at: string | null;
  is_active: boolean;
  sales_status?: CategorySalesStatus;
  /** section = pilih section (kuota diisi EO), seat = kursi bernomor (kuota = jumlah kursi section yang dipetakan) */
  selection_mode?: "section" | "seat";
}

export type TermsGroup = { title: string; items: string[] };
export type GalleryImage = { id: number; url: string; sort_order: number };
export type LineupArtist = { id: number; name: string; genre: string; photo_url: string };

export interface StudioEventDetail extends StudioEvent {
  ticket_categories: StudioCategory[];
  gallery: GalleryImage[];
  lineup: LineupArtist[];
  terms: TermsGroup[];
  terms_conditions: string;
  /** gambar denah kursi; null = belum ada */
  seatmap?: { name: string; images: string[] } | null;
}

export interface StudioArtist {
  id: number;
  organizer_id?: number;
  organizer_name?: string;
  event_count?: number;
  name: string;
  genre: string;
  photo_url: string;
  bio: string;
}

export type OrderStatus = "pending_payment" | "paid" | "expired" | "rejected" | "refunded" | "cancelled";

export interface StudioOrder {
  id: number;
  customer_id: number;
  event_id: number;
  ticket_category_id: number;
  quantity: number;
  total_price: string | number;
  status: OrderStatus;
  expires_at: string | null;
  created_at: string;
  paid_at?: string | null;
  event_title?: string;
  category_name?: string;
  customer_name?: string | null;
  customer_email?: string | null;
  organizer_name?: string;
  verified_by_name?: string | null;
}

export interface StudioOrderDetail extends StudioOrder {
  tickets?: { id: number; is_scanned: boolean }[];
  [key: string]: unknown;
}

export interface DashboardKpi {
  revenue: number;
  tickets_sold: number;
  pending_reserved: number;
  checked_in: number;
  revenue_7d: number;
  revenue_prev_7d: number;
  sold_7d: number;
  sold_prev_7d: number;
  tickets_issued?: number;
  events_total?: number;
  events_published?: number;
  events_draft?: number;
}

export interface DashboardCategory {
  event_id: number;
  event_title: string;
  category_id: number;
  name: string;
  quota: number;
  sold: number;
  pending: number;
  remaining: number;
  revenue: number;
}

/** GET /admin/dashboard — kuota per kategori, check-in, tren 7 hari. */
export interface SalesDashboard {
  revenue: number;
  ticket_sold: number;
  remaining_ticket: number;
  popular_category: string;
  peak_purchase_hour: number;
  kpi?: DashboardKpi;
  per_category?: DashboardCategory[];
  recent_orders?: StudioOrder[];
  /** pembayaran Midtrans yang perlu refund manual: terlambat atau ganda (belum ditandai selesai) */
  refunds_required?: RefundRequired[];
}

export type RefundReason = "quota" | "seats" | "cancelled" | "rejected" | "duplicate" | "after_refund";

/** Satu pembayaran Midtrans yang perlu dikembalikan (payment_refunds). */
export interface RefundRequired {
  /** id refund (bukan id order) */
  id: number;
  order_id: number;
  event_id: number;
  event_title: string;
  category_name: string | null;
  quantity: number;
  total_price: string | number;
  full_name: string;
  email: string;
  phone: string;
  status: OrderStatus;
  reason: RefundReason;
  amount: string | number;
  created_at: string;
  payment_ref: string;
  transaction_id: string | null;
  payment_type: string | null;
}

export interface SalesPoint {
  date: string;
  tickets: number;
  revenue: number;
}

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** ISO (UTC/offset apa pun) -> nilai <input type="datetime-local"> dalam WIB. */
export function toWibInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 16);
}

/** Nilai datetime-local (dianggap WIB) -> ISO 8601 dengan offset +07:00, atau null. */
export function fromWibInput(value: string): string | null {
  if (!value) return null;
  return `${value}:00+07:00`;
}

/** Format tanggal-jam WIB untuk tampilan (mono). */
export function formatWib(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleString(locale === "en" ? "en-GB" : "id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  })} WIB`;
}

export const toNumber = (v: string | number | null | undefined) => (v === null || v === undefined ? 0 : Number(v));

/** Body PUT /backstage/events/:id dari data event + perubahan (backend mewajibkan semua field utama). */
export function eventPayload(ev: StudioEvent & { description: string }, changes: Partial<Record<string, unknown>> = {}) {
  return {
    title: ev.title,
    artist_id: ev.artist_id,
    category: ev.category,
    venue: ev.venue,
    date: ev.date,
    poster_url: ev.poster_url ?? "",
    banner_url: ev.banner_url ?? "",
    description: ev.description ?? "",
    sales_start_at: ev.sales_start_at,
    sales_end_at: ev.sales_end_at,
    ...changes,
  };
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Render S&K terstruktur ke HTML — sama dengan backend (utils/terms.ts) supaya pratinjau = halaman pelanggan. */
export function termsToHtml(groups: TermsGroup[]): string {
  return groups
    .map((g) => {
      const items = g.items.map((i) => i.trim()).filter(Boolean);
      const title = g.title.trim() ? `<h3>${escapeHtml(g.title.trim())}</h3>` : "";
      return title + (items.length ? `<ol>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ol>` : "");
    })
    .join("");
}
