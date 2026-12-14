"use client";

import { MapPin, Calendar, Layers, Building2 } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ConcertDetail } from "@/types/type";
import { categoryLabels } from "@/lib/concert-labels";
import { EventArtwork, useEventImage } from "@/components/concerts/event-poster";

const DESKTOP_RATIO = 520 / 252;

export default function ConcertHero({ concert }: { concert: ConcertDetail }) {
  // tanpa gambar: latar polos bg-stage + poster pengganti, bukan banner situs lain.
  // Desktop (DESIGN §2.5): bingkai tetap 520×252 menempel ke tepi bawah hero (tanpa celah, sudut bawah siku,
  // sudut atas membulat); hero hanya punya padding atas. Judul panjang memanjangkan hero, poster tetap di bawah.
  // EventArtwork memilih poster/banner yang paling cocok, cover kalau potongannya kecil, selain itu utuh di atas
  // blur gambar yang sama — bingkai selalu terisi penuh.
  const desktop = useEventImage(concert.poster_url, concert.banner_url, DESKTOP_RATIO);
  const backdrop = desktop.src || concert.photo_url || "";

  const t = useTranslations("ConcertDetail");
  const format = useFormatter();
  const dateObj = new Date(concert.date);
  // jam selesai hanya ditampilkan bila diisi EO (tidak ditebak)
  const endDate = concert.end_date ? new Date(concert.end_date) : null;
  const time = { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" } as const;
  const schedule = t(endDate ? "schedule" : "scheduleStart", {
    date: format.dateTime(dateObj, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }),
    start: format.dateTime(dateObj, time),
    end: endDate ? format.dateTime(endDate, time) : "",
  });

  return (
    <section
      id="concert-hero"
      className="relative w-full bg-stage lg:min-h-[300px]"
    >
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden">
        {backdrop && (
          <div
            className="absolute inset-0 scale-110 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url(${backdrop})`,
              filter: "blur(40px) brightness(0.4)",
            }}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/25 to-black/40" />
      </div>

      {/* lg: tanpa padding bawah dan grid mengisi tinggi hero, supaya poster (self-end) menempel ke tepi bawah */}
      <div className="relative mx-auto flex max-w-[1440px] items-center px-2 py-8 sm:px-4 lg:min-h-[300px] lg:items-stretch lg:px-6 lg:pt-6 lg:pb-0">
        <div className="grid w-full grid-cols-1 items-center gap-4 lg:grid-cols-[minmax(0,1fr)_520px] lg:gap-4">
          {/* mobile/tablet: kotak poster desktop disembunyikan, jadi gambar tampil di bingkai 16:9
              (banner diutamakan; poster portrait tampil utuh di atas latar blur) */}
          <div className="relative aspect-video w-full overflow-hidden rounded-xl lg:hidden">
            <EventArtwork poster={concert.poster_url} banner={concert.banner_url} title={concert.title} size="lg" loading="eager" ratio={16 / 9} />
          </div>
          <div className="min-w-0 text-white lg:self-center lg:py-6">
          <h1 className="text-[22px] font-bold leading-tight tracking-tight sm:text-[26px] lg:text-[30px]">
            {concert.title}
          </h1>

          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 text-[14px]">
              <MapPin
                className="h-5 w-5 shrink-0 text-white/80"
                strokeWidth={1.8}
              />
              <span className="font-medium">{concert.venue}</span>
            </div>

            <div className="flex items-center gap-3 text-[14px]">
              <Calendar
                className="h-5 w-5 shrink-0 text-white/80"
                strokeWidth={1.8}
              />
              <span className="font-medium">
                {schedule}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[14px]">
              <Layers
                className="h-5 w-5 shrink-0 text-white/80"
                strokeWidth={1.8}
              />

              <span className="font-medium tracking-wide">
                {categoryLabels(concert.category, concert.genre).join("  •  ")}
              </span>
            </div>

            {concert.organizer?.name && (
              <div className="flex items-center gap-3 text-[14px]">
                <Building2 className="h-5 w-5 shrink-0 text-white/80" strokeWidth={1.8} />
                <span className="font-medium">{t("organizedBy", { name: concert.organizer.name })}</span>
              </div>
            )}
          </div>
          </div>

          <div data-hero-poster className="relative hidden h-[252px] w-[520px] self-end overflow-hidden rounded-t-xl lg:block">
            <EventArtwork poster={concert.poster_url} banner={concert.banner_url} title={concert.title} size="lg" loading="eager" ratio={DESKTOP_RATIO} />
          </div>
        </div>
      </div>
    </section>
  );
}