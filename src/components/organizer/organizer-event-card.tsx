"use client";

import { CalendarDays, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EventArtwork } from "@/components/concerts/event-poster";
import { formatRupiah } from "@/lib/service-fee";
import type { PublicOrganizerEvent } from "@/lib/organizer-profile";

/** Kartu event di profil publik EO (gaya Loket): poster, nama, tanggal, harga, lalu penyelenggara (foto + nama). */
export function OrganizerEventCard({ event: e, organizer }: { event: PublicOrganizerEvent; organizer: { name: string; avatar_url: string } }) {
  const t = useTranslations("OrganizerProfile");
  const locale = useLocale();
  const d = new Date(e.date);
  const date = isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  const price = e.min_price === null ? null : Number(e.min_price);

  return (
    <Link
      href={`/concerts/${e.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-sm transition-[box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
    >
      <div className="relative aspect-[2.26/1] overflow-hidden bg-muted">
        <EventArtwork poster={e.poster_url} banner={e.banner_url} title={e.title} ratio={2.26} />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-4">
        <h3 className="line-clamp-2 text-[15px] font-semibold leading-6 text-foreground group-hover:text-primary">{e.title}</h3>
        {date && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-3.5 shrink-0" aria-hidden />
            {date}
          </p>
        )}
        <p className="text-sm font-bold text-foreground">{price === null ? "-" : price === 0 ? t("free") : formatRupiah(price)}</p>
        <div className="mt-auto flex items-center gap-2 border-t border-dashed border-border pt-3">
          <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted text-muted-foreground">
            {organizer.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary
              <img src={organizer.avatar_url} alt="" className="size-full object-cover" />
            ) : (
              <UserRound className="size-3.5" aria-hidden />
            )}
          </span>
          <span className="truncate text-sm text-muted-foreground">{organizer.name}</span>
        </div>
      </div>
    </Link>
  );
}
