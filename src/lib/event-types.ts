import {
  Bike,
  Ellipsis,
  Map as MapIcon,
  Music2,
  Presentation,
  Store,
  Theater,
  Trophy,
  Users,
  Wrench,
  Dumbbell,
  type LucideIcon,
} from "lucide-react";

/**
 * Tipe event (filter "Semua Tipe", mengikuti LOKET). Sama dengan backend `src/utils/event-types.ts` dan
 * CHECK `events_event_type_check` (migration 020). Label di messages `EventTypes.names.<slug>`.
 * Ikon diberi latar `tone` bergantian dari palet Wavy (pink, biru, ungu) — token saja.
 */
export const EVENT_TYPES = [
  { slug: "balapan", icon: Bike },
  { slug: "festival", icon: Store },
  { slug: "komunitas", icon: Users },
  { slug: "konferensi", icon: Presentation },
  { slug: "konser", icon: Music2 },
  { slug: "lainnya", icon: Ellipsis },
  { slug: "pertunjukan", icon: Theater },
  { slug: "sesi-olahraga", icon: Dumbbell },
  { slug: "tur", icon: MapIcon },
  { slug: "turnamen", icon: Trophy },
  { slug: "workshop", icon: Wrench },
] as const satisfies readonly { slug: string; icon: LucideIcon }[];

export type EventType = (typeof EVENT_TYPES)[number]["slug"];
export const EVENT_TYPE_SLUGS = EVENT_TYPES.map((t) => t.slug) as EventType[];

const TONES = ["bg-primary/10 text-primary", "bg-info-subtle text-info", "bg-primary-glow/10 text-primary-glow"] as const;
export const eventTypeTone = (i: number) => TONES[i % TONES.length];

export const isEventType = (v: unknown): v is EventType => typeof v === "string" && (EVENT_TYPE_SLUGS as string[]).includes(v);
