"use client";

import { useTranslations } from "next-intl";
import { Eye, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { btn } from "@/components/admin/admin-ui";
import type { ConcertDetail, SalesStatus, TicketCategory } from "@/types/type";
import ConcertHero from "@/components/concerts/concert-hero";
import ConcertDescription from "@/components/concerts/concert-description";
import ConcertGallery from "@/components/concerts/concert-gallery";
import ConcertTicketSidebar from "@/components/concerts/concert-ticket-sidebar";
import ConcertTerms from "@/components/concerts/concert-terms";
import ConcertArtist from "@/components/concerts/concert-artist";
import ConcertLineup from "@/components/concerts/concert-lineup";
import { publishBlockers, useWorkspaceEvent } from "@/components/backstage/event-workspace";
import { bsGet } from "@/lib/backstage-session";
import type { StudioArtist } from "@/lib/backoffice";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession } from "@/hooks/use-backstage-session";
import { useNow } from "@/hooks/use-now";

/**
 * Pratinjau halaman detail konser dengan KOMPONEN YANG SAMA seperti /concerts/[id] (hero, deskripsi, galeri,
 * tiket, S&K, artis). Kategori nonaktif disembunyikan seperti di halaman pelanggan. Tidak bisa diklik (inert).
 */
export default function EventPreviewPage() {
  const t = useTranslations("Backstage.content");
  const tDetail = useTranslations("ConcertDetail");
  const { event: ev } = useWorkspaceEvent();
  const now = useNow(60_000);
  // genre & bio headliner: halaman publik mengambilnya dari tabel artis (baris kategori "Musik • Orkestra",
  // bagian Artis). Event backstage hanya membawa artist_name, jadi ambil dari daftar artis EO yang sama.
  const { ready, isAdmin } = useBackstageSession();
  const artistsPath = isAdmin ? `/backstage/artists?organizer_id=${ev.organizer_id}` : "/backstage/artists";
  const artists = useApiResource(ready ? artistsPath : null, () => bsGet<StudioArtist[]>(artistsPath));
  const headliner = artists.data?.find((a) => a.id === ev.artist_id);

  const categories: TicketCategory[] = ev.ticket_categories
    .filter((c) => c.is_active)
    .map((c) => ({
      id: c.id,
      event_id: c.event_id,
      name: c.name,
      price: c.price,
      quota: c.quota,
      sold: c.sold,
      remaining: c.remaining,
      benefits: c.benefits,
      sales_status: (c.sales_status === "inactive" ? "closed" : c.sales_status) as SalesStatus | undefined,
    }));
  const concert: ConcertDetail = {
    id: ev.id,
    title: ev.title,
    category: ev.category,
    venue: ev.venue,
    date: ev.date,
    poster_url: ev.poster_url,
    banner_url: ev.banner_url,
    status: ev.status,
    artist_name: ev.artist_name ?? "",
    min_price: categories.length ? Math.min(...categories.map((c) => Number(c.price))) : null,
    remaining: ev.total_remaining ?? 0,
    artist_id: ev.artist_id,
    description: ev.description,
    genre: headliner?.genre ?? "",
    photo_url: headliner?.photo_url ?? "",
    bio: headliner?.bio ?? "",
    organizer: ev.organizer_name ? { id: ev.organizer_id, name: ev.organizer_name } : undefined,
    countdown_seconds: Math.max(0, Math.floor((new Date(ev.date).getTime() - now) / 1000)),
    gallery: ev.gallery.map((g) => g.url),
    seatmap: null,
    terms_conditions: ev.terms_conditions,
    sales_status: ev.sales_status ?? "closed",
    sales_start_at: ev.sales_start_at,
    sales_end_at: ev.sales_end_at,
    ticket_categories: categories,
    reviews: [],
    avg_rating: 0,
    review_count: 0,
  };

  // Layar penuh: komponen detail konser memakai breakpoint viewport, jadi pratinjau dirender selebar layar
  // supaya tata letaknya sama persis dengan /concerts/[id].
  return (
    <div role="dialog" aria-modal="true" aria-label={t("previewTitle")} className="fixed inset-0 z-50 overflow-y-auto bg-background">
      <div className="sticky top-0 z-50 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-2 backdrop-blur">
        <p className="flex min-w-0 items-center gap-2 text-xs text-info">
          <Eye className="h-4 w-4 shrink-0" />
          <span className="truncate">{ev.status === "draft" ? t("previewDraft") : t("previewLive")}</span>
        </p>
        <Link href={`/backstage/events/${ev.id}`} className={btn.dark}>
          <X className="h-4 w-4" />
          {t("previewClose")}
        </Link>
      </div>
      <div inert>
        <ConcertHero concert={concert} />
        {/* grid sama dengan /concerts/[id]: konten kiri, kolom kanan 520px */}
        <div className="mx-auto max-w-[1440px] px-2 sm:px-4 lg:px-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_520px]">
        <div className="min-w-0 space-y-6 pb-10 pt-6">
          {!publishBlockers(ev).description ? <ConcertDescription description={concert.description} /> : <p className="text-sm text-muted-foreground">{t("descriptionEmpty")}</p>}
          {!!concert.gallery?.length && <ConcertGallery gallery={concert.gallery} seatmap={null} posterUrl={concert.poster_url} title={concert.title} />}
          {categories.length > 0 && (
            <ConcertTicketSidebar
              categories={categories}
              salesStatus={concert.sales_status}
              salesStartAt={concert.sales_start_at}
              salesEndAt={concert.sales_end_at}
              eventTitle={concert.title}
            />
          )}
          <ConcertTerms terms={concert.terms_conditions || tDetail("defaultTerms")} />
          <ConcertArtist artistName={concert.artist_name} bio={concert.bio} genre={concert.genre} isFollowing={false} onFollow={() => {}} />
          <ConcertLineup artists={ev.lineup.filter((a) => a.id !== ev.artist_id)} />
        </div>
        </div>
        </div>
      </div>
    </div>
  );
}
