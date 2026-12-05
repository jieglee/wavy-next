"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import type { ConcertDetail } from "@/types/type";
import type { VenueResponse } from "@/lib/venue/api";

// three.js hanya di browser: dimuat terpisah (code-splitting) setelah halaman tampil.
const StadiumScene = dynamic(() => import("./stadium-scene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

function SceneLoading() {
  const t = useTranslations("Venue");
  return <LoadingState label={t("loadingScene")} className="h-full justify-center text-white" />;
}

export default function VenuePicker({ concertId }: { concertId: string }) {
  const t = useTranslations("Venue");
  const venue = useApiResource(`venue-${concertId}`, () => apiGet<VenueResponse>(`/concerts/${concertId}/venue`));
  const concert = useApiResource(`concert-${concertId}`, () => apiGet<ConcertDetail>(`/concerts/${concertId}`));
  const loading = venue.loading || concert.loading;
  const error = venue.error ?? concert.error;

  return (
    <div className="flex h-dvh flex-col bg-stage text-white">
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2 sm:px-5">
        <Link href={`/concerts/${concertId}`} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/10 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          {t("back")}
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold sm:text-base">{concert.data?.title ?? t("title")}</h1>
          {venue.data?.template && <p className="truncate text-xs text-white/60">{venue.data.template.name}</p>}
        </div>
      </header>
      <main className="relative min-h-0 flex-1">
        {loading ? (
          <LoadingState label={t("loading")} className="h-full justify-center text-white" />
        ) : error !== undefined || !venue.data || !concert.data ? (
          <div className="mx-auto max-w-md p-6 text-foreground">
            <ErrorState error={error} onRetry={() => { venue.reload(); concert.reload(); }} />
          </div>
        ) : venue.data.template ? (
          <StadiumScene layout={venue.data.template.layout} title={concert.data.title} />
        ) : (
          <p className="p-6 text-sm text-white/70">{t("noVenue")}</p>
        )}
      </main>
    </div>
  );
}
