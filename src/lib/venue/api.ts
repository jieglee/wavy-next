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
};

export type VenueResponse = {
  template: VenueTemplate | null;
  sections: { key: string; category_id: number }[];
  categories: VenueCategory[];
  sales_status: SalesStatus;
};
