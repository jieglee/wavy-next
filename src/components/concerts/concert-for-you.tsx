"use client";
import { useTranslations } from "next-intl";
import { Calendar } from "lucide-react";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { EmptyState, ErrorState, LoadingState } from "@/components/states/async-states";
import type { Concert, SalesStatus } from "@/types/type";
import ConcertCard from "@/components/concerts/concert-card";
interface DisplayEvent { id: number; title: string; organizer: string; location: string; price: string | null; poster_url?: string; banner_url?: string; date: string; salesStatus?: SalesStatus; }
// dekorasi kartu tanpa poster (bukan data)
import { Carousel } from "@/components/landing/motion/lineup-rail";
import type { Concert } from "@/types/type";

const extractConcerts = (data: unknown): Concert[] => {
  if (Array.isArray(data)) return data as Concert[];
  if (data && typeof data === "object") { const d = data as Record<string, unknown>; if (Array.isArray(d.concerts)) return d.concerts as Concert[]; if (Array.isArray(d.data)) return d.data as Concert[]; if (Array.isArray(d.events)) return d.events as Concert[]; if (d.concerts && typeof d.concerts === "object" && Array.isArray((d.concerts as Record<string, unknown>).data)) return (d.concerts as Record<string, unknown>).data as Concert[]; }
  return [];
};
const toDisplay = (c: Concert): DisplayEvent => ({ id: c.id, title: c.title, organizer: c.artist_name || "", location: c.venue || "", price: c.min_price ? Number(c.min_price).toLocaleString("id-ID") : null, poster_url: c.poster_url, banner_url: c.banner_url, date: c.date, salesStatus: c.sales_status });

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
      {forYou.loading ? <LoadingState /> : forYou.error ? <ErrorState error={forYou.error} onRetry={forYou.reload} /> : events.length === 0 ? <EmptyState title={t("empty")} /> : (
      <div className="relative">
        {canScrollLeft && <button onClick={() => scrollByCard(-1)} aria-label={t("prev")} className="absolute left-0 sm:-left-4 top-21.5 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-foreground shadow-lg transition-transform hover:scale-105 sm:top-54"><ArrowLeftIcon className="h-4 w-4" /></button>}
        {canScrollRight && <button onClick={() => scrollByCard(1)} aria-label={t("next")} className="absolute right-0 sm:-right-4 top-21.5 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-foreground shadow-lg transition-transform hover:scale-105 sm:top-54"><ArrowRightIcon className="h-4 w-4" /></button>}
        <div ref={scrollerRef} className="scrollbar-hide -mx-2 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-2 py-4">
          {events.slice(0, 8).map((event) => (
            <ConcertCard
              key={event.id}
              id={event.id}
              title={event.title}
              location={event.location}
              organizer={event.organizer}
              price={event.price}
              poster_url={event.poster_url}
              banner_url={event.banner_url}
              date={event.date}
              salesStatus={event.salesStatus}
              className="w-72.5 shrink-0 snap-start sm:w-80"
            />
          ))}
        </div>
      </div>
      )}
      {forYou.loading ? <LoadingState /> : forYou.error ? <ErrorState error={forYou.error} onRetry={forYou.reload} /> : events.length === 0 ? <EmptyState title={t("empty")} /> : <Carousel items={events} />}
    </section>
  );
}
