// Profil publik Event Creator & Tier Saya — tipe respons backend:
//   GET/PUT /backstage/profile, PATCH /backstage/profile/images, PUT /backstage/profile/slug, GET /backstage/tier
//   GET /organizers/:key, GET /organizers/:key/events (publik)
import type { SalesStatus } from "@/types/type";

export type OrganizerProfile = {
  id: number;
  name: string;
  email: string;
  email_verified: boolean;
  whatsapp: string;
  slug: string | null;
  slug_locked: boolean;
  avatar_url: string;
  banner_url: string;
  address: string;
  about: string;
  featured_event_id: number | null;
  twitter: string;
  instagram: string;
  facebook_url: string;
  created_at: string;
  events: { id: number; title: string; date: string }[];
};

export const ABOUT_MAX = 1000;
export const SLUG_RE = /^(?=.*[a-z])(?!.*--)[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

/** Path profil publik: slug bila ada, selain itu id. */
export const organizerPath = (o: { slug?: string | null; id: number | string }) => `/organizer/${o.slug || o.id}`;

export type TierKey = "business" | "pro" | "elite";
export type TierTargets = { gmv: number; events: number; tickets: number };
export type TierInfo = {
  tier: TierKey;
  fee_percent: number;
  period: { start: string; end: string };
  updated_at: string;
  stats: TierTargets;
  next: null | {
    tier: TierKey;
    targets: TierTargets;
    progress: TierTargets;
    overall: number;
    remaining: TierTargets;
  };
  tiers: { key: TierKey; fee_percent: number; targets: TierTargets | null }[];
};

export type PublicOrganizerEvent = {
  id: number;
  title: string;
  date: string;
  venue: string;
  poster_url: string;
  banner_url: string;
  min_price: string | null;
  sales_status: SalesStatus;
};

export type PublicOrganizer = {
  id: number;
  slug: string | null;
  name: string;
  avatar_url: string;
  banner_url: string;
  address: string;
  about: string;
  twitter: string;
  instagram: string;
  facebook_url: string;
  created_at: string;
  featured_event: PublicOrganizerEvent | null;
  counts: { active: number; past: number };
};

export type EventTab = "active" | "past";
export type EventSort = "start_asc" | "start_desc" | "name_asc" | "name_desc";
export const EVENT_SORTS: EventSort[] = ["start_asc", "start_desc", "name_asc", "name_desc"];
export const EVENTS_PER_PAGE = 12;

export type OrganizerEventsPage = { items: PublicOrganizerEvent[]; total: number; page: number; limit: number };

/** Persen 0..100 dengan satu desimal bila perlu (mis. 12.5%). */
export const percent = (ratio: number) => `${Math.round(Math.min(1, Math.max(0, ratio)) * 1000) / 10}%`;
