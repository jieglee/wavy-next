"use client";

import { CalendarDays, MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EventArtwork } from "@/components/concerts/event-poster";
import { isOnline, priceOf } from "@/lib/event-search";
import type { Concert } from "@/types/type";

/**
 * Kartu hasil pencarian ala LOKET: banner asli (rasio seragam) di atas, nama event, tanggal & lokasi,
 * harga di bawah, lalu penyelenggara. Badge Gratis / Habis Terjual / Penjualan Ditutup di atas banner.
 * Seluruh kartu adalah satu tautan ke detail event.
 */
export function SearchEventCard({ concert: c }: { concert: Concert }) {
  const t = useTranslations("ConcertsExplore.card");
  const locale = useLocale();
  const price = priceOf(c);
  const d = new Date(c.date);
  const date = isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(locale === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "short", year: "numeric" });
  const status = c.sales_status === "sold_out" ? t("soldOut") : c.sales_status === "closed" ? t("closed") : null;

  return (
    <Link
      href={`/concerts/${c.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-sm transition-[box-shadow,translate,border-color] duration-200 hover:-translate-y-0.5 hover:border-foreground/15 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-info"
    >
      <div className="relative aspect-[2.26/1] overflow-hidden bg-muted">
        <EventArtwork poster={c.poster_url} banner={c.banner_url} title={c.title} ratio={2.26} />
        {(price === 0 || status) && (
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {price === 0 && (
              <span className="rounded-md bg-success px-2 py-0.5 text-[11px] font-bold text-background">{t("free")}</span>
            )}
            {status && (
              <span className="rounded-md bg-foreground/85 px-2 py-0.5 text-[11px] font-bold text-background">{status}</span>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.75rem] text-[15px] font-semibold leading-snug text-foreground group-hover:text-primary">
          {c.title}
        </h3>
        <div className="mt-2 space-y-1 text-[13px] text-muted-foreground">
          {date && (
            <p className="flex items-center gap-1.5">
              <CalendarDays className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{date}</span>
            </p>
          )}
          <p className="flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{isOnline(c) ? t("online") : c.venue || "-"}</span>
          </p>
        </div>
        <p className="mt-auto pt-3 text-base font-bold text-foreground">
          {price === null ? (
            <span className="text-sm font-medium text-muted-foreground">{t("noPrice")}</span>
          ) : price === 0 ? (
            t("free")
          ) : (
            `Rp${price.toLocaleString("id-ID")}`
          )}
        </p>
        {c.organizer_name && (
          <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">
              {c.organizer_name.charAt(0).toUpperCase()}
            </span>
            <span className="truncate text-xs text-muted-foreground">{c.organizer_name}</span>
          </div>
        )}
      </div>
    </Link>
  );
}
