"use client";

import { CalendarDays, MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EventArtwork } from "@/components/concerts/event-poster";
import { isOnline, priceOf } from "@/lib/event-search";
import type { Concert } from "@/types/type";

/**
 * Kartu hasil pencarian /concerts, gaya sama dengan EventCard (landing): banner 2.26:1 tanpa bingkai,
 * hover kartu naik + bayangan primary, banner lebih terang, kilau kaca kiri→kanan, judul terangkat 3D.
 * Isi: nama event, tanggal, lokasi, lalu "Oleh {EO}" (tanpa harga).
 * Badge Gratis / Habis Terjual / Penjualan Ditutup di atas banner. Seluruh kartu satu tautan.
 */
export function SearchEventCard({ concert: c }: { concert: Concert }) {
  const t = useTranslations("ConcertsExplore.card");
  const tf = useTranslations("FeaturedEvents");
  const locale = useLocale();
  const d = new Date(c.date);
  const date = isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric" });
  const status = c.sales_status === "sold_out" ? t("soldOut") : c.sales_status === "closed" ? t("closed") : null;
  const free = priceOf(c) === 0;
  const organizer = c.organizer_name || c.artist_name || "";

  return (
    <Link href={`/concerts/${c.id}`} className="group block h-full">
      <div className="flex flex-col gap-3">
        <div className="relative rounded-lg transition-[translate,box-shadow] duration-300 ease-out motion-safe:group-hover:-translate-y-1 group-hover:shadow-[0_18px_30px_-18px_color-mix(in_oklab,var(--primary)_65%,transparent)]">
          <div className="relative aspect-[2.26/1] overflow-hidden rounded-lg bg-muted transition-[filter] duration-300 group-hover:brightness-110 group-hover:saturate-110">
            <EventArtwork poster={c.poster_url} banner={c.banner_url} title={c.title} ratio={2.26} />
          </div>
          {/* efek kaca: kilau miring lewat dari kiri ke kanan saat di-hover */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-lg">
            <div className="absolute inset-0 -translate-x-full bg-[linear-gradient(115deg,transparent_30%,color-mix(in_oklab,white_26%,transparent)_50%,transparent_72%)] opacity-0 transition-[translate,opacity] duration-700 ease-out group-hover:translate-x-full group-hover:opacity-100" />
          </div>
          {(free || status) && (
            <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
              {free && <span className="rounded-md bg-success px-2 py-0.5 text-[11px] font-bold text-background">{t("free")}</span>}
              {status && (
                <span className="rounded-md bg-foreground/85 px-2 py-0.5 text-[11px] font-bold text-background">{status}</span>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="line-clamp-1 transform-gpu text-[18px] font-semibold leading-7 text-foreground transition-[transform,text-shadow,color] duration-300 ease-out group-hover:text-primary group-hover:[text-shadow:0_8px_18px_color-mix(in_oklab,var(--primary)_26%,transparent)] group-hover:[transform:perspective(900px)_translateZ(12px)_rotateX(4deg)]">
            {c.title}
          </h3>
          {date && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{date}</span>
            </p>
          )}
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{isOnline(c) ? t("online") : c.venue || "-"}</span>
          </p>
          {organizer && (
            <p className="mt-1 line-clamp-1 border-t border-dashed border-border pt-3 text-sm text-muted-foreground">
              {tf("byOrganizer", { organizer })}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
