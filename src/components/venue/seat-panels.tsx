"use client";

import type { ReactNode, Ref, RefObject } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Clock, Eye, Lock, Maximize2, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatIDR } from "@/lib/price";
import type { SeatRef } from "@/lib/venue/api";
import { PREVIEW_H, PREVIEW_W, formatCountdown, type SeatState } from "@/lib/venue/seat-pick";

const STATE_DOT: Record<SeatState, string> = {
  available: "bg-success",
  held: "bg-warning",
  sold: "bg-muted-foreground",
  picked: "bg-primary",
  selected: "bg-background",
};

export function SeatLegend({ className }: { className?: string }) {
  const t = useTranslations("Venue.seat.state");
  return (
    <ul
      aria-label={t("legend")}
      className={cn(
        "flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-foreground/80",
        className,
      )}
    >
      {(["available", "held", "sold", "picked", "selected"] as const).map((s) => (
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
        "pointer-events-none absolute left-0 top-0 z-10 w-52 rounded-xl border border-border bg-background shadow-sm p-3 text-foreground shadow-xl transition-opacity",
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
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-foreground/70">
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
    <figure className="mt-4 overflow-hidden rounded-xl border border-border bg-black/40">
      <canvas
        ref={canvasRef}
        width={PREVIEW_W}
        height={PREVIEW_H}
        aria-label={label}
        className="block aspect-video w-full"
      />
      <figcaption className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="min-w-0 text-xs text-foreground/80">{label}</span>
        <button
          type="button"
          onClick={onFullscreen}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs font-medium hover:bg-muted"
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
        seconds <= 60 ? "bg-destructive/20 text-destructive" : "bg-muted text-foreground/90",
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
  title,
  empty,
  onRemove,
  onFocus,
  children,
}: {
  seats: SeatRef[];
  /** sisa waktu tahan; kosong = daftar kursi yang baru dipilih (belum ditahan) */
  seconds?: number;
  title?: string;
  empty?: string;
  onRemove: (s: SeatRef) => void;
  /** lompat ke kursi ini di peta */
  onFocus?: (s: SeatRef) => void;
  children?: ReactNode;
}) {
  const t = useTranslations("Venue.seat");
  const heading = title ?? t("selectedTitle");
  return (
    <section aria-label={heading} className="mt-4 rounded-xl border border-border p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold">
          {heading} ({seats.length})
        </h3>
        {seats.length > 0 && seconds !== undefined && <HoldTimer seconds={seconds} />}
      </div>
      {seats.length === 0 ? (
        <p className="text-xs text-foreground/60">{empty ?? t("selectedEmpty")}</p>
      ) : (
        <ul className="space-y-1">
          {seats.map((s) => (
            <li
              key={`${s.section}-${s.row}-${s.seat}`}
              className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-2 py-1.5 text-sm"
            >
              {onFocus ? (
                <button type="button" onClick={() => onFocus(s)} className="min-w-0 flex-1 truncate text-left hover:underline">
                  {t("label", s)}
                </button>
              ) : (
                t("label", s)
              )}
              <button
                type="button"
                onClick={() => onRemove(s)}
                aria-label={t("remove", s)}
                className="rounded p-1 text-foreground/70 hover:bg-muted hover:text-foreground"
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

/** Breadcrumb di atas peta: Semua section › Section X › Baris Y, Kursi Z (tiap tingkat bisa diklik kembali). */
export function VenueBreadcrumb({
  section,
  seat,
  onAll,
  onSection,
}: {
  section: string | null;
  seat: { row: number; seat: number } | null;
  onAll: () => void;
  onSection: () => void;
}) {
  const t = useTranslations("Venue.crumb");
  const item = "rounded-md px-1.5 py-0.5 hover:bg-muted hover:text-foreground";
  return (
    <nav aria-label={t("label")} className="max-w-full overflow-x-auto rounded-xl bg-background shadow-sm px-2 py-1.5 text-xs backdrop-blur scrollbar-hide">
      <ol className="flex items-center gap-0.5 whitespace-nowrap text-foreground/70">
        <li>
          {section ? (
            <button type="button" onClick={onAll} className={item}>
              {t("all")}
            </button>
          ) : (
            <span aria-current="page" className="px-1.5 font-semibold text-foreground">
              {t("all")}
            </span>
          )}
        </li>
        {section && (
          <li className="inline-flex items-center gap-0.5">
            <ChevronRight aria-hidden className="h-3.5 w-3.5 text-foreground/40" />
            {seat ? (
              <button type="button" onClick={onSection} className={item}>
                {t("section", { section })}
              </button>
            ) : (
              <span aria-current="page" className="px-1.5 font-semibold text-foreground">
                {t("section", { section })}
              </span>
            )}
          </li>
        )}
        {section && seat && (
          <li className="inline-flex items-center gap-0.5">
            <ChevronRight aria-hidden className="h-3.5 w-3.5 text-foreground/40" />
            <span aria-current="page" className="px-1.5 font-semibold text-foreground">
              {t("seat", seat)}
            </span>
          </li>
        )}
      </ol>
    </nav>
  );
}

/**
 * Bar info kursi di bawah peta: Section, Baris, Kursi, kategori (warna), harga, perkiraan jarak ke panggung,
 * "Lihat dari sini" dan "Tahan kursi" (hold yang sudah ada; kursi milikmu = "Lepas kursi").
 */
export function SeatInfoBar({
  seat,
  category,
  colorVar,
  price,
  distance,
  state,
  pending,
  inSeatView,
  onView,
  onBack,
  onHold,
  holdCount,
  onUnpick,
}: {
  seat: SeatRef;
  category?: string;
  colorVar: string;
  price?: string | number;
  distance: number;
  state: SeatState;
  pending: boolean;
  inSeatView: boolean;
  onView: () => void;
  onBack: () => void;
  onHold: () => void;
  /** jumlah kursi yang akan ditahan sekaligus (kursi dipilih + kursi ini) */
  holdCount: number;
  onUnpick: () => void;
}) {
  const t = useTranslations("Venue.seat");
  const fact = (label: string, value: ReactNode) => (
    <div className="min-w-0">
      <dt className="text-[10px] uppercase tracking-wide text-foreground/50">{label}</dt>
      <dd className="truncate text-sm font-semibold">{value}</dd>
    </div>
  );
  return (
    <section
      aria-label={t("label", seat)}
      className="rounded-2xl border border-border bg-background shadow-sm p-3 text-foreground shadow-2xl backdrop-blur"
    >
      {/* HP: ringkas dua baris */}
      <div className="sm:hidden">
        <p className="text-sm font-bold">{t("label", seat)}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-foreground/75">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: colorVar }} />
            {category ?? "—"}
          </span>
          <span>{price !== undefined ? formatIDR(Number(price)) : "—"}</span>
          <span>
            {t("infoDistance")} {t("meters", { n: distance })}
          </span>
        </p>
      </div>
      <dl className="hidden grid-cols-6 gap-x-3 gap-y-2 sm:grid">
        {fact(t("infoSection"), seat.section)}
        {fact(t("infoRow"), seat.row)}
        {fact(t("infoSeat"), seat.seat)}
        {fact(
          t("infoCategory"),
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorVar }} />
            <span className="truncate">{category ?? "—"}</span>
          </span>,
        )}
        {fact(t("infoPrice"), price !== undefined ? formatIDR(Number(price)) : "—")}
        {fact(t("infoDistance"), t("meters", { n: distance }))}
      </dl>
      <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-3">
        <span className="inline-flex items-center gap-1.5 text-xs text-foreground/70">
          <span className={cn("h-2 w-2 rounded-sm", STATE_DOT[state])} />
          {t(`state.${state}`)}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            onClick={inSeatView ? onBack : onView}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            {inSeatView ? <Undo2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {inSeatView ? t("backToMap") : t("viewHere")}
          </button>
          {state === "picked" && (
            <button
              type="button"
              onClick={onUnpick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
            >
              <X className="h-3.5 w-3.5" />
              {t("unpick")}
            </button>
          )}
          <button
            type="button"
            onClick={onHold}
            disabled={pending || state === "held" || state === "sold"}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-40",
              state === "selected"
                ? "border border-border hover:bg-muted"
                : "bg-primary text-primary-foreground hover:brightness-110",
            )}
          >
            {state === "selected" ? <X className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {state === "selected" ? t("release") : holdCount > 1 ? t("holdMany", { n: holdCount }) : t("hold")}
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Pilih kursi tanpa mouse/3D: Baris + Kursi (select), lalu fokus ke kursi itu (bar info & "Kamu di sini").
 * Kursi terjual/ditahan tetap bisa dipilih untuk dilihat, tetapi tidak bisa ditahan.
 */
export function SeatJump({
  seats,
  value,
  onChange,
}: {
  seats: { row: number; seat: number }[];
  value: { row: number; seat: number } | null;
  onChange: (row: number, seat: number) => void;
}) {
  const t = useTranslations("Venue.seat");
  const rows = [...new Set(seats.map((s) => s.row))].sort((a, b) => a - b);
  const row = value?.row ?? rows[0];
  const inRow = seats.filter((s) => s.row === row).map((s) => s.seat).sort((a, b) => a - b);
  const sel = "h-9 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground";
  return (
    <fieldset className="grid grid-cols-2 gap-2">
      <legend className="mb-1 text-xs text-foreground/70">{t("jump")}</legend>
      <label className="text-xs text-foreground/60">
        {t("infoRow")}
        <select className={sel} value={row ?? ""} onChange={(e) => onChange(Number(e.target.value), value?.seat && seats.some((s) => s.row === Number(e.target.value) && s.seat === value.seat) ? value.seat : 1)}>
          {rows.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-foreground/60">
        {t("infoSeat")}
        <select className={sel} value={value && value.row === row ? value.seat : ""} onChange={(e) => onChange(row, Number(e.target.value))}>
          {!value && <option value="">—</option>}
          {inRow.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}
