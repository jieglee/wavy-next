export interface Concert {
  id: number;
  title: string;
  category: string;
  /** tipe event (migration 020): konser, festival, workshop, ... (lib/event-types.ts) */
  event_type?: string;
  venue: string;
  date: string;
  /** jam selesai opsional (migration 022); null = hanya jam mulai yang ditampilkan */
  end_date?: string | null;
  poster_url: string;
  banner_url?: string;
  status: string;
  artist_name: string;
  min_price: string | number | null;
  remaining: number;
  /** dihitung backend (GET /concerts dan /concerts/:id) */
  sales_status?: SalesStatus;
  /** penyelenggara (EO) — dikirim GET /concerts */
  organizer_id?: number | string;
  organizer_name?: string;
  /** tautan singkat & foto profil publik EO (GET /concerts) */
  organizer_slug?: string | null;
  organizer_avatar?: string;
}

export interface TicketCategory {
  id: number;
  event_id: number;
  name: string;
  price: string | number;
  quota: number;
  sold: number;
  remaining?: number;
  benefits?: string;
  // dikirim GET /concerts/:id; tidak ada di endpoint admin
  sales_status?: SalesStatus;
  /** periode penjualan kategori (v3); null = ikut tenggat event. Kategori nonaktif tidak dikirim ke pelanggan. */
  sales_start_at?: string | null;
  sales_end_at?: string | null;
  /** section = pilih section, seat = pilih kursi bernomor di peta venue */
  selection_mode?: "section" | "seat";
}

// status penjualan dari backend (wavy-backend src/utils/sales-status.ts)
export type SalesStatus = "upcoming" | "open" | "closed" | "sold_out";

export interface Review {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  customer_name: string;
  customer_id?: number;
  event_id?: number;
}

export interface ConcertDetail extends Concert {
  artist_id: number;
  description: string;
  genre: string;
  photo_url: string;
  bio: string;
  countdown_seconds: number;
  gallery?: string[];
  seatmap?: { name: string; images: string[] } | null;
  terms_conditions?: string | null;
  sales_status: SalesStatus;
  sales_start_at: string | null; // null = tanpa batas awal
  sales_end_at: string | null; // null = tanpa batas akhir
  ticket_categories: TicketCategory[];
  /** EO penyelenggara (v3) */
  organizer?: { id: number; name: string };
  /** key template venue 3D; null = event tanpa denah (beli lewat tampilan daftar/checkout) */
  venue_template?: string | null;
  /** line up selain headliner (v3) */
  lineup?: { id: number; name: string; genre: string; photo_url: string }[];
  reviews: Review[];
  avg_rating: number;
  review_count: number;
}

export interface Order {
  id: number;
  customer_id: number;
  event_id: number;
  ticket_category_id: number;
  quantity: number;
  /** harga tiket x jumlah (pendapatan tiket EO) */
  total_price: string | number;
  /** biaya pembeli (migration 013); order lama 0 */
  platform_fee?: string | number;
  protection_fee?: string | number;
  /** total_price + platform_fee + protection_fee = yang ditagih ke customer */
  grand_total?: string | number;
  /** kanal Midtrans Snap pilihan customer (lihat PAYMENT_CHANNEL_GROUPS) */
  payment_channel?: string | null;
  status: OrderStatus;
  expires_at: string | null;
  created_at: string;
  // join dari backend (LEFT JOIN: null jika event/kategori sudah dihapus)
  event_title?: string | null;
  category_name?: string | null;
  poster_url?: string | null;
  banner_url?: string | null;
  event_date?: string | null;
  venue?: string | null;
  full_name?: string;
  email?: string;
  phone?: string;
  id_number?: string;
  birth_date?: string | null;
  gender?: string | null;
  wa_consent?: string | null;
  /** pembayaran Midtrans yang tidak menerbitkan tiket & perlu dikembalikan (migration 011). Tanpa catatan internal. */
  refunds?: OrderRefund[];
  /** pemegang per tiket dari checkout (NIK ter-mask) */
  holders?: {
    position: number;
    full_name: string;
    id_number: string;
    seat_section?: string | null;
    seat_row?: number | null;
    seat_number?: number | null;
  }[];
  /** pengiriman WhatsApp terakhir untuk order ini (GET /orders/:id) */
  whatsapp_last?: { id: number; template: string; status: "sent" | "failed"; error: string; created_at: string } | null;
}

// status order dari backend; "expired" = pending yang lewat 15 menit (lazy expiry)
export type RefundReason = "quota" | "seats" | "cancelled" | "rejected" | "duplicate" | "after_refund";

/** Refund yang terlihat customer: status + pesan opsional dari admin/EO. */
export interface OrderRefund {
  id: number;
  reason: RefundReason;
  amount: number | string;
  created_at: string;
  handled_at: string | null;
  customer_message: string;
}

export type OrderStatus = "pending_payment" | "paid" | "rejected" | "refunded" | "expired" | "cancelled";

export interface FavoritesResponse {
  artists: { favorite_id: number; id: number; name: string; genre: string; photo_url: string }[];
}

export interface Ticket {
  id: number;
  order_id: number;
  owner_id: number;
  /** kode 12 karakter untuk Input kode di gate (v3) */
  code?: string;
  qr_code: string;
  is_scanned: boolean;
  /** nama pemegang tiket (checkout / penerima transfer); NIK pemegang selalu ter-mask */
  holder_name?: string;
  holder_id_number?: string;
  /** kategori kursi bernomor: Section / Baris / Kursi (null untuk kategori per section) */
  seat_section?: string | null;
  seat_row?: number | null;
  seat_number?: number | null;
  event_id: number;
  title: string;
  date: string;
  venue: string;
  category: string;
  poster_url: string;
}

export interface CustomerLevel {
  attended_concerts: number;
  level: number;
  level_label: string;
}

export interface Artist {
  id: number;
  name: string;
  genre: string;
  photo_url: string;
  bio: string;
  follower_count?: number;
}

export interface NotificationItem {
  id: number;
  customer_id: number;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
}

// GET /admin/stats
export interface AdminStats {
  // GET /admin/platform/stats (v3) menambah jumlah EO per status & staff aktif
  organizers_by_status?: { pending: number; active: number; rejected: number; suspended: number };
  organizers_awaiting_review?: number;
  active_staff_count?: number;
  customer_count: number;
  event_count: number;
  published_event_count: number;
  order_count: number;
  paid_order_count: number;
  revenue: number;
  ticket_sold: number;
  orders_by_status: Record<OrderStatus, number>;
}

// GET /admin/stats/daily?days=
export interface AdminDailyPoint {
  date: string; // YYYY-MM-DD (WIB)
  orders: number;
  tickets: number;
  revenue: number;
}

// GET /admin/stats/top-events
export interface AdminTopEvent {
  id: number;
  title: string;
  status: string;
  artist_name: string | null;
  tickets_sold: number;
  revenue: number;
}

// GET /admin/orders/recent
export interface AdminRecentOrder {
  id: number;
  status: string;
  quantity: number;
  total_price: number;
  created_at: string;
  paid_at: string | null;
  event_id: number;
  event_title: string;
  customer_name: string;
}

export interface AdminCustomer {
  id: number;
  name: string | null;
  email: string;
  created_at: string;
  order_count: number;
  spend: number;
}
