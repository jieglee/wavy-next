import type { SalesStatus } from "@/types/type";
import type { VenueTemplate } from "./layout";

// GET /concerts/:id/venue (wavy-backend venue.service.publicVenue)
export type VenueCategory = {
  id: number;
  name: string;
  price: string | number;
  quota: number;
  remaining: number;
  benefits: string;
  sales_status: SalesStatus;
  sales_start_at: string | null;
  sales_end_at: string | null;
  /** section = pilih section (kuota kategori), seat = pilih kursi bernomor */
  selection_mode?: "section" | "seat";
};

/** GET /concerts/:id/seats?section= — hanya kursi yang tidak tersedia, [baris, kursi]. */
export type SeatStatusResponse = {
  section: string;
  sold: [number, number][];
  held: [number, number][];
};

/** GET /concerts/:id/seats/status — kursi tidak tersedia di semua section kursi, [section, baris, kursi]. */
export type SeatStatusAllResponse = {
  sold: [string, number, number][];
  held: [string, number, number][];
};

export type SeatRef = { section: string; row: number; seat: number };

/** GET/POST /concerts/:id/seats/hold — hold kursi milik pelanggan (10 menit). */
export type SeatHold = {
  category_id: number | null;
  expires_at: string | null;
  seats: SeatRef[];
};

export type VenueResponse = {
  template: VenueTemplate | null;
  sections: { key: string; category_id: number }[];
  categories: VenueCategory[];
  sales_status: SalesStatus;
};
