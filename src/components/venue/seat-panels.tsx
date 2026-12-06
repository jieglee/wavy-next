"use client";

import type { ReactNode, Ref, RefObject } from "react";
import { useTranslations } from "next-intl";
import { Clock, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import type { SeatRef } from "@/lib/venue/api";
import { PREVIEW_H, PREVIEW_W, formatCountdown, type SeatState } from "@/lib/venue/seat-pick";

const STATE_DOT: Record<SeatState, string> = {
  available: "bg-success",
  held: "bg-warning",
  sold: "bg-muted-foreground",
  selected: "bg-background",
};

export function SeatLegend({ className }: { className?: string }) {
  const t = useTranslations("Venue.seat.state");
  return (
    <ul
      aria-label={t("legend")}
      className={cn(
        "flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/80",
        className,
      )}
    >
      {(["available", "held", "sold", "selected"] as const).map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-sm", STATE_DOT[s])} />
          {t(s)}
        </li>
      ))}
    </ul>
  );
}

export function SeatTooltip({
  ref,
  seat,
  state,
  price,
}: {
  ref: Ref<HTMLDivElement>;
  seat: SeatRef | null;
  state?: SeatState;
  price?: string | number;
}) {
  const t = useTranslations("Venue.seat");
  return (
    <div
      ref={ref}
      role="tooltip"
      aria-hidden={!seat}
      className={cn(
        "pointer-events-none absolute left-0 top-0 z-10 w-52 rounded-xl border border-white/10 bg-stage/95 p-3 text-white shadow-xl transition-opacity",
        seat ? "opacity-100" : "opacity-0",
      )}
    >
      {seat && (
        <>
          <p className="text-sm font-bold">{t("label", seat)}</p>
          {price !== undefined && (
            <p className="mt-1 text-sm">{formatIDR(Number(price))}</p>
          )}
          {state && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-white/70">
              <span className={cn("h-2 w-2 rounded-sm", STATE_DOT[state])} />
              {t(`state.${state}`)}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/** Jendela pratinjau 320×180 (kamera kedua di scene) + label + tombol layar penuh. */
export function SeatPreview({
  canvasRef,
  label,
  onFullscreen,
}: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  label: string;
  onFullscreen: () => void;
}) {
  const t = useTranslations("Venue.seat");
  return (
    <figure className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/40">
      <canvas
        ref={canvasRef}
        width={PREVIEW_W}
        height={PREVIEW_H}
        aria-label={label}
        className="block aspect-video w-full"
      />
      <figcaption className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="min-w-0 text-xs text-white/80">{label}</span>
        <button
          type="button"
          onClick={onFullscreen}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/20 px-2 py-1 text-xs font-medium hover:bg-white/10"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          {t("fullscreen")}
        </button>
      </figcaption>
    </figure>
  );
}

export function HoldTimer({ seconds }: { seconds: number }) {
  const t = useTranslations("Venue.seat");
  return (
    <p
      role="timer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        seconds <= 60 ? "bg-destructive/20 text-destructive" : "bg-white/10 text-white/90",
      )}
    >
      <Clock className="h-3.5 w-3.5" />
      {t("holdTimer", { time: formatCountdown(seconds) })}
    </p>
  );
}

export function SelectedSeats({
  seats,
  seconds,
  onRemove,
  children,
}: {
  seats: SeatRef[];
  seconds: number;
  onRemove: (s: SeatRef) => void;
  children?: ReactNode;
}) {
  const t = useTranslations("Venue.seat");
  return (
    <section aria-label={t("selectedTitle")} className="mt-4 rounded-xl border border-white/10 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">
          {t("selectedTitle")} ({seats.length})
        </h3>
        {seats.length > 0 && <HoldTimer seconds={seconds} />}
      </div>
      {seats.length === 0 ? (
        <p className="text-xs text-white/60">{t("selectedEmpty")}</p>
      ) : (
        <ul className="space-y-1">
          {seats.map((s) => (
            <li
              key={`${s.section}-${s.row}-${s.seat}`}
              className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5 text-sm"
            >
              {t("label", s)}
              <button
                type="button"
                onClick={() => onRemove(s)}
                aria-label={t("remove", s)}
                className="rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {children}
    </section>
  );
}
