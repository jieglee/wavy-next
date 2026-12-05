"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { buildSections, type VenueLayout } from "@/lib/venue/layout";
import { sectionInfoMap, type SectionInfo } from "@/lib/venue/sections";
import type { ConcertDetail } from "@/types/type";
import type { VenueResponse } from "@/lib/venue/api";
import { SectionDetail, SectionTooltip, StatusLegend } from "./venue-panels";

// three.js hanya di browser: dimuat terpisah (code-splitting) setelah halaman tampil.
const StadiumScene = dynamic(() => import("./stadium-scene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

function SceneLoading() {
  const t = useTranslations("Venue");
  return <LoadingState label={t("loadingScene")} className="h-full justify-center text-white" />;
}

/** Nama area section: label tingkat (Tribun Bawah) atau label blok floor (VIP Floor). */
export function useAreaLabels(layout: VenueLayout | undefined) {
  return useMemo(
    () => new Map(layout ? buildSections(layout).map((s) => [s.key, s.kind === "tier" ? s.tierLabel : s.label]) : []),
    [layout]
  );
}

export default function VenuePicker({ concertId }: { concertId: string }) {
  const t = useTranslations("Venue");
  const venue = useApiResource(`venue-${concertId}`, () => apiGet<VenueResponse>(`/concerts/${concertId}/venue`));
  const concert = useApiResource(`concert-${concertId}`, () => apiGet<ConcertDetail>(`/concerts/${concertId}`));
  const loading = venue.loading || concert.loading;
  const error = venue.error ?? concert.error;
  const layout = venue.data?.template?.layout;

  const info = useMemo(
    () => (venue.data && layout ? sectionInfoMap(venue.data, buildSections(layout).map((s) => s.key)) : new Map<string, SectionInfo>()),
    [venue.data, layout]
  );
  const areas = useAreaLabels(layout);

  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  // posisi tooltip diubah langsung lewat ref (tanpa re-render tiap gerakan pointer)
  const stageRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const placeTip = useCallback((e: PointerEvent) => {
    const box = stageRef.current?.getBoundingClientRect();
    const tip = tipRef.current;
    if (!box || !tip) return;
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    // balik ke kiri/atas kalau dekat tepi
    const flipX = x + tip.offsetWidth + 24 > box.width;
    const flipY = y + tip.offsetHeight + 24 > box.height;
    tip.style.transform = `translate(${flipX ? x - tip.offsetWidth - 14 : x + 14}px, ${flipY ? y - tip.offsetHeight - 14 : y + 14}px)`;
  }, []);
  const onHover = useCallback(
    (key: string | null, e?: PointerEvent) => {
      setHovered(key);
      document.body.style.cursor = key ? "pointer" : "";
      if (e) requestAnimationFrame(() => placeTip(e));
    },
    [placeTip]
  );

  return (
    <div className="flex h-dvh flex-col bg-stage text-white">
      <header className="flex items-center gap-3 border-b border-white/10 px-3 py-2 sm:px-5">
        <Link
          href={`/concerts/${concertId}`}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("back")}
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold sm:text-base">{concert.data?.title ?? t("title")}</h1>
          {venue.data?.template && <p className="truncate text-xs text-white/60">{venue.data.template.name}</p>}
        </div>
      </header>
      <main className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        {loading ? (
          <LoadingState label={t("loading")} className="h-full w-full justify-center text-white" />
        ) : error !== undefined || !venue.data || !concert.data ? (
          <div className="mx-auto max-w-md p-6 text-foreground">
            <ErrorState
              error={error}
              onRetry={() => {
                venue.reload();
                concert.reload();
              }}
            />
          </div>
        ) : layout ? (
          <>
            <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden" onPointerLeave={() => onHover(null)}>
              <StadiumScene
                layout={layout}
                title={concert.data.title}
                info={info}
                hovered={hovered}
                selected={selected}
                onHover={onHover}
                onMove={placeTip}
                onSelect={setSelected}
              />
              <SectionTooltip ref={tipRef} info={hovered ? info.get(hovered) : undefined} area={hovered ? areas.get(hovered) : undefined} />
              <StatusLegend className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)]" />
            </div>
            {selected && (
              <SectionDetail
                info={info.get(selected)}
                area={areas.get(selected)}
                onClose={() => setSelected(null)}
              />
            )}
          </>
        ) : (
          <p className="p-6 text-sm text-white/70">{t("noVenue")}</p>
        )}
      </main>
    </div>
  );
}
