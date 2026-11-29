"use client";
import { useTranslations } from "next-intl";
import { Calendar } from "lucide-react";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/async-states";
import { Carousel } from "@/components/landing/motion/lineup-rail";
import type { Concert } from "@/types/type";

const extractConcerts = (data: unknown): Concert[] => {
  if (Array.isArray(data)) return data as Concert[];
  if (data && typeof data === "object") { const d = data as Record<string, unknown>; if (Array.isArray(d.concerts)) return d.concerts as Concert[]; if (Array.isArray(d.data)) return d.data as Concert[]; if (Array.isArray(d.events)) return d.events as Concert[]; if (d.concerts && typeof d.concerts === "object" && Array.isArray((d.concerts as Record<string, unknown>).data)) return (d.concerts as Record<string, unknown>).data as Concert[]; }
  return [];
};

// /concerts dulu; kalau kosong pakai /homepage. Tanpa data karangan.
async function loadForYou(excludeId: string | number): Promise<Concert[]> {
  const notSelf = (c: Concert) => String(c.id) !== String(excludeId);
  const concerts = extractConcerts(await apiGet<unknown>("/concerts")).filter(notSelf);
  const list = concerts.length > 0 ? concerts : extractConcerts(await apiGet<unknown>("/homepage")).filter(notSelf);
  return list.slice(0, 8);
}

// Kartu & carousel sama dengan rail di landing (EventCard, 4 per layar di desktop).
export default function ConcertForYou({ excludeId }: { excludeId: string | number }) {
  const t = useTranslations("FeaturedEvents");
  const tDetail = useTranslations("ConcertDetail");
  const forYou = useApiResource(`for-you-${excludeId}`, () => loadForYou(excludeId));
  const events = forYou.data ?? [];
  return (
    <section className="mt-10 max-md:overflow-x-clip">
      <div className="mb-6 flex items-center gap-2">
        <Calendar className="h-6 w-6 shrink-0 text-primary" strokeWidth={3} />
        <h2 className="font-display text-xl font-bold text-foreground sm:text-2xl">{tDetail("forYou")}</h2>
      </div>
      {forYou.loading ? <LoadingState /> : forYou.error ? <ErrorState error={forYou.error} onRetry={forYou.reload} /> : events.length === 0 ? <EmptyState title={t("empty")} /> : <Carousel items={events} />}
    </section>
  );
}
