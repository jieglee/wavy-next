"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Eye, List, Lock, Maximize2, Sparkles, Undo2 } from "lucide-react";
import toast from "react-hot-toast";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError, apiGet, getAuthToken } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { seatEyePose, seatViewpoint, stageDistance, type SeatPose } from "@/lib/venue/layout";
import { sectionSeats, type SeatSpot } from "@/lib/venue/seats";
import {
  bestAdjacentSeats,
  secondsLeft,
  seatId,
  type SeatState,
} from "@/lib/venue/seat-pick";
import type { SeatRef } from "@/lib/venue/api";
import { isSeatTaken, useAllSeatStatus, useSeatHold, useSeatStatus } from "./use-seats";
import { SeatInfoBar, SeatJump, SeatLegend, SeatPreview, SeatTooltip, SelectedSeats, VenueBreadcrumb } from "./seat-panels";
import { useApiResource } from "@/hooks/use-api-resource";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { buildSections, type VenueLayout } from "@/lib/venue/layout";
import {
  isBuyable,
  mappedCategories,
  sectionInfoMap,
  type SectionInfo,
} from "@/lib/venue/sections";
import type { ConcertDetail } from "@/types/type";
import type { VenueResponse } from "@/lib/venue/api";
import {
  CategoryList,
  ConcertToggle,
  PriceLegend,
  QuantityPicker,
  SectionDetail,
  SectionTooltip,
  StatusLegend,
  sectionPaint,
  tokenVar,
} from "./venue-panels";
import { VenueMap2D } from "./venue-map-2d";
import { formatIDR } from "@/lib/price";
import { cn } from "@/lib/utils";
import type { SceneQuality, SeatDetail, VenueView } from "./stadium-scene";
import type { SeatBoard } from "./seat-models";

/** Batas tiket per checkout (sama dengan checkout & backend). */
const MAX_PER_ORDER = 4;

// three.js hanya di browser: dimuat terpisah (code-splitting) setelah halaman tampil.
const StadiumScene = dynamic(() => import("./stadium-scene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

function SceneLoading() {
  const t = useTranslations("Venue");
  return (
    <LoadingState
      label={t("loadingScene")}
      className="h-full justify-center text-foreground"
    />
  );
}

/** WebGL tersedia? (dicek sekali di browser; server menganggap ada supaya markup awal sama). */
let webglCache: boolean | undefined;
function detectWebgl() {
  if (webglCache === undefined) {
    try {
      const c = document.createElement("canvas");
      webglCache = !!(c.getContext("webgl2") ?? c.getContext("webgl"));
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
}
const noopSubscribe = () => () => {};
export const useWebglSupported = () =>
  useSyncExternalStore(noopSubscribe, detectWebgl, () => true);

/** Kunci sessionStorage checkout (sama dengan halaman checkout). */
export const checkoutStorageKey = (concertId: string) =>
  `wavy-checkout-${concertId}`;

/**
 * Bawa pilihan dari peta ke checkout yang sudah ada: qtyMap satu kategori + langsung step 2 (data pemesan).
 * origin "venue": Kembali / pilih ulang di Detail Pesanan kembali ke peta ini, bukan ke Pilih Tiket.
 * Data form yang sudah diisi sebelumnya dipertahankan.
 */
export function handOffToCheckout(
  concertId: string,
  categoryId: number,
  qty: number,
  extra: Record<string, unknown> = {},
) {
  const key = checkoutStorageKey(concertId);
  let prev: Record<string, unknown> = {};
  try {
    prev = JSON.parse(sessionStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    prev = {};
  }
  try {
    sessionStorage.setItem(
      key,
      // pilihan baru = sesi pemesanan baru: batas waktu lama (bisa sudah lewat) tidak dibawa; Detail Pesanan membuatnya
      JSON.stringify({ ...prev, qtyMap: { [categoryId]: qty }, step: 2, origin: "venue", bookingExpiresAt: null, ...extra }),
    );
  } catch {
    /* storage penuh: checkout mulai dari step 1 */
  }
}

/** Nama area section: label tingkat (Tribun Bawah) atau label blok floor (VIP Floor). */
export function useAreaLabels(layout: VenueLayout | undefined) {
  return useMemo(
    () =>
      new Map(
        layout
          ? buildSections(layout).map((s) => [
              s.key,
              s.kind === "tier" ? s.tierLabel : s.label,
            ])
          : [],
      ),
    [layout],
  );
}

/** Detik sekarang, berdetak tiap detik hanya selama `active`. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

/** Nilai yang baru diteruskan setelah `ms` tanpa perubahan (pratinjau kursi: 150 ms). */
function useDebounced<T>(value: T, ms: number) {
  const [out, setOut] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setOut(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return out;
}

/** Mode konser disimpan per perangkat (default menyala). */
const CONCERT_KEY = "wavy_venue_concert";
function useConcertMode() {
  const [on, setOn] = useState(() => {
    try {
      return typeof window === "undefined" || localStorage.getItem(CONCERT_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const set = useCallback((v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(CONCERT_KEY, v ? "1" : "0");
    } catch {
      /* penyimpanan diblokir: pilihan berlaku sampai halaman ditutup */
    }
  }, []);
  return [on, set] as const;
}

const reduceQuery = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (cb: () => void) => {
  const m = window.matchMedia(reduceQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribeReduce, () => window.matchMedia(reduceQuery).matches, () => false);
}

const sameSeat = (a: SeatRef, b: SeatRef) =>
  a.section === b.section && a.row === b.row && a.seat === b.seat;

export default function VenuePicker({ concertId }: { concertId: string }) {
  const t = useTranslations("Venue");
  const ts = useTranslations("Venue.seat");
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const search = useSearchParams();
  const holdRanOut = search.get("hold") === "expired";
  const webgl = useWebglSupported();
  const venue = useApiResource(`venue-${concertId}`, () =>
    apiGet<VenueResponse>(`/concerts/${concertId}/venue`),
  );
  const concert = useApiResource(`concert-${concertId}`, () =>
    apiGet<ConcertDetail>(`/concerts/${concertId}`),
  );
  const layout = venue.data?.template?.layout;

  const info = useMemo(
    () =>
      venue.data && layout
        ? sectionInfoMap(
            venue.data,
            buildSections(layout).map((s) => s.key),
          )
        : new Map<string, SectionInfo>(),
    [venue.data, layout],
  );
  const areas = useAreaLabels(layout);
  const listHref = `/concerts/${concertId}/checkout`;
  // pilihan dari peta langsung ke Detail Pesanan (tanpa singgah Pilih Tiket); tampilan daftar tetap lewat listHref
  const detailsHref = `/concerts/${concertId}/checkout/details`;

  // Event tanpa denah venue tidak boleh berakhir di error/404: langsung ke tampilan daftar (checkout step 1).
  // Tanpa denah = /venue membalas template null, detail konser menyebut venue_template null, atau
  // endpoint /venue tidak ada (404, backend lama) padahal konsernya ada. 404 tetap untuk konser yang tidak ada.
  const venueMissing = venue.error instanceof ApiError && venue.error.status === 404;
  const noTemplate =
    (!!venue.data && !venue.data.template) ||
    (!!concert.data && (concert.data.venue_template === null || venueMissing));
  const loading = venue.loading || concert.loading || noTemplate;
  const error = concert.error ?? venue.error;
  useEffect(() => {
    if (noTemplate) router.replace(listHref);
  }, [noTemplate, router, listHref]);

  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<VenueView>({ mode: "home" });
  const [qty, setQty] = useState(1);
  const [concertMode, setConcertMode] = useConcertMode();
  const reducedMotion = usePrefersReducedMotion();
  // FPS rendah (PerformanceMonitor) -> efek berat dimatikan sampai halaman dimuat ulang
  const [quality, setQuality] = useState<SceneQuality>("high");
  const dropQuality = useCallback(() => setQuality("low"), []);
  const showFps = search.get("fps") === "1";
  const [fps, setFps] = useState<number | null>(null);

  const select = useCallback((key: string) => {
    setSelected(key);
    setQty(1);
    setView({ mode: "focus", key });
  }, []);
  const clear = useCallback(() => {
    setSelected(null);
    setView({ mode: "home" });
  }, []);
  const categories = useMemo(
    () => (venue.data ? mappedCategories(venue.data) : []),
    [venue.data],
  );
  const focusCategory = (keys: string[]) => {
    const best = keys.find((k) => isBuyable(info.get(k))) ?? keys[0];
    if (best) select(best);
  };
  const selectedInfo = selected ? info.get(selected) : undefined;
  const maxQty = Math.min(
    MAX_PER_ORDER,
    selectedInfo?.category?.remaining ?? 0,
  );

  const proceed = () => {
    const c = selectedInfo?.category;
    if (!c || !selected || !isBuyable(selectedInfo)) return;
    handOffToCheckout(concertId, c.id, Math.min(qty, maxQty), {
      section: selected,
      seats: null,
      holdExpiresAt: null,
    });
    router.push(detailsHref);
  };

  // ---------- kursi bernomor (kategori selection_mode = seat) ----------
  const seatMode = selectedInfo?.category?.selection_mode === "seat";
  const spots = useMemo(
    () => (layout && selected && seatMode ? sectionSeats(layout, selected) : []),
    [layout, selected, seatMode],
  );
  const status = useSeatStatus(concertId, seatMode ? selected : null);
  const { hold, setSeats, pending, expired } = useSeatHold(concertId);
  const mySeats = useMemo(() => hold?.seats ?? [], [hold]);
  const now = useNow(mySeats.length > 0);
  const left = secondsLeft(hold?.expires_at ?? null, now);
  const holdLost = mySeats.length > 0 && left <= 0;
  const refreshSeats = status.refresh;
  useEffect(() => {
    if (!holdLost) return;
    expired();
    refreshSeats();
    toast.error(ts("holdExpired"));
  }, [holdLost, expired, refreshSeats, ts]);

  const mine = useMemo(
    () => new Set(mySeats.filter((s) => s.section === selected).map((s) => seatId(s.row, s.seat))),
    [mySeats, selected],
  );
  // kursi yang dipilih tapi belum ditahan; berlaku untuk section yang sedang dibuka saja
  const [draftAt, setDraftAt] = useState<{ key: string; seats: SeatSpot[] }>({ key: "", seats: [] });
  const draft = useMemo(() => (draftAt.key === selected ? draftAt.seats : []), [draftAt, selected]);
  const picked = useMemo(() => new Set(draft.map((s) => seatId(s.row, s.seat))), [draft]);
  const setDraft = useCallback(
    (seats: SeatSpot[]) => setDraftAt({ key: selected ?? "", seats }),
    [selected],
  );
  const seatState = useCallback(
    (row: number, seat: number): SeatState => {
      const id = seatId(row, seat);
      if (mine.has(id)) return "selected";
      if (status.sold.has(id)) return "sold";
      if (status.held.has(id)) return "held";
      if (picked.has(id)) return "picked";
      return "available";
    },
    [mine, picked, status.sold, status.held],
  );
  // ---------- status kursi semua section (peta stadion) ----------
  const seatSections = useMemo(() => {
    const seatCats = new Set(
      (venue.data?.categories ?? []).filter((c) => c.selection_mode === "seat").map((c) => c.id),
    );
    return new Set((venue.data?.sections ?? []).filter((s) => seatCats.has(s.category_id)).map((s) => s.key));
  }, [venue.data]);
  const all = useAllSeatStatus(concertId, seatSections.size > 0);
  const mineAll = useMemo(() => new Set(mySeats.map((s) => `${s.section}|${s.row}-${s.seat}`)), [mySeats]);
  const board = useMemo<SeatBoard>(() => {
    const state = (section: string, row: number, seat: number): SeatState => {
      const id = seatId(row, seat);
      if (mineAll.has(`${section}|${id}`)) return "selected";
      // section yang sedang dibuka memakai status per section (lebih baru), lainnya status massal
      const book = section === selected && status.loaded ? status : all.book.get(section);
      if (book?.sold.has(id)) return "sold";
      if (book?.held.has(id)) return "held";
      if (section === selected && picked.has(id)) return "picked";
      return "available";
    };
    return {
      seatSections,
      state,
      version: `${all.book.size}:${[...all.book.values()].map((b) => b.sold.size + b.held.size).join(",")}|${[...mineAll].join(",")}|${selected}:${status.sold.size}:${status.held.size}|${[...picked].join(",")}`,
    };
  }, [seatSections, all.book, mineAll, selected, status, picked]);

  // kursi disimpan bersama key section-nya: ganti section = otomatis tidak berlaku lagi
  const [hoverAt, setHoverAt] = useState<{ key: string; spot: SeatSpot } | null>(null);
  const [focusAt, setFocusAt] = useState<{ key: string; spot: SeatSpot } | null>(null);
  const hoverSeat = hoverAt && hoverAt.key === selected ? hoverAt.spot : null;
  const focusSeat = focusAt && focusAt.key === selected ? focusAt.spot : null;
  const setFocusSeat = useCallback(
    (spot: SeatSpot) => selected && setFocusAt({ key: selected, spot }),
    [selected],
  );
  const seatTipRef = useRef<HTMLDivElement>(null);

  const commitSeats = async (next: SeatRef[]): Promise<boolean> => {
    if (!getAuthToken()) {
      toast.error(ts("loginFirst"));
      router.push("/auth/login");
      return false;
    }
    try {
      await setSeats(next);
      return true;
    } catch (e) {
      toast.error(isSeatTaken(e) ? ts("taken") : errorMessage(e));
      return false;
    } finally {
      status.refresh();
      all.refresh();
    }
  };
  /** Lompat ke kursi yang sedang ditahan (bisa di section lain). */
  const focusHeld = (r: SeatRef) => {
    if (!layout) return;
    const spot = sectionSeats(layout, r.section).find((x) => x.row === r.row && x.seat === r.seat);
    if (!spot) return;
    if (r.section !== selected) select(r.section);
    setFocusAt({ key: r.section, spot });
    setView({ mode: "focus", key: r.section });
  };
  /** Kursi yang sudah kamu tahan di kategori section ini (ganti kategori = hold lama diganti). */
  const keptSeats = () => (hold?.category_id === selectedInfo?.category?.id ? mySeats : []);
  /** Klik kursi di peta: fokus + masukkan ke daftar dipilih (kalau tersedia). Belum ditahan. */
  const pickSeat = (spot: SeatSpot) => {
    if (!selected) return;
    setFocusSeat(spot);
    if (seatState(spot.row, spot.seat) !== "available" || !isBuyable(selectedInfo)) return;
    if (keptSeats().length + draft.length >= MAX_PER_ORDER) {
      toast.error(ts("max", { max: MAX_PER_ORDER }));
      return;
    }
    setDraft([...draft, spot]);
  };
  const unpickSeat = (r: { row: number; seat: number }) =>
    setDraft(draft.filter((s) => s.row !== r.row || s.seat !== r.seat));
  /** Kursi yang akan ditahan oleh tombol "Tahan": semua yang dipilih + kursi fokus kalau masih tersedia. */
  const toHold = (extra: SeatSpot | null) => {
    const list = draft.filter((s) => seatState(s.row, s.seat) === "picked");
    if (extra && seatState(extra.row, extra.seat) === "available") list.push(extra);
    return list;
  };
  /** Tahan semua kursi yang dipilih sekaligus (satu permintaan hold). */
  const holdPicked = async (extra: SeatSpot | null = null) => {
    if (!selected || pending) return;
    const list = toHold(extra);
    if (!list.length) return;
    const keep = keptSeats();
    if (keep.length + list.length > MAX_PER_ORDER) {
      toast.error(ts("max", { max: MAX_PER_ORDER }));
      return;
    }
    const ok = await commitSeats([...keep, ...list.map((s) => ({ section: selected, row: s.row, seat: s.seat }))]);
    if (ok) setDraftAt({ key: "", seats: [] });
  };
  /** Tombol di bar info: lepas kursi yang kamu tahan, atau tahan semua yang dipilih. */
  const toggleSeat = (spot: SeatSpot) => {
    if (!selected || pending) return;
    if (seatState(spot.row, spot.seat) === "selected") {
      const ref: SeatRef = { section: selected, row: spot.row, seat: spot.seat };
      return void commitSeats(mySeats.filter((s) => !sameSeat(s, ref)));
    }
    void holdPicked(spot);
  };
  /** "Pilihkan kursi terbaik": isi daftar dipilih dengan kursi bersebelahan terbaik, lalu tekan Tahan. */
  const pickBest = () => {
    if (!selected) return;
    if (keptSeats().length + qty > MAX_PER_ORDER) {
      toast.error(ts("max", { max: MAX_PER_ORDER }));
      return;
    }
    const blocked = new Set([...status.sold, ...status.held, ...mine]);
    const best = bestAdjacentSeats(spots, blocked, qty);
    if (!best) {
      toast.error(ts("noAdjacent", { n: qty }));
      return;
    }
    setDraft(best);
    setFocusSeat(best[0]);
  };
  const proceedSeats = () => {
    if (!hold?.category_id || !mySeats.length || holdLost) return;
    handOffToCheckout(concertId, hold.category_id, mySeats.length, {
      section: mySeats[0].section,
      seats: mySeats,
      holdExpiresAt: hold.expires_at,
    });
    router.push(detailsHref);
  };
  const seatCategory = venue.data?.categories.find((c) => c.id === hold?.category_id);

  const placeSeatTip = useCallback((e: PointerEvent) => {
    const box = stageRef.current?.getBoundingClientRect();
    const tip = seatTipRef.current;
    if (!box || !tip) return;
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const flipX = x + tip.offsetWidth + 24 > box.width;
    const flipY = y + tip.offsetHeight + 24 > box.height;
    tip.style.transform = `translate(${flipX ? x - tip.offsetWidth - 14 : x + 14}px, ${flipY ? y - tip.offsetHeight - 14 : y + 14}px)`;
  }, []);
  const onSeatHover = useCallback(
    (spot: SeatSpot | null, e?: PointerEvent) => {
      setHoverAt((prev) =>
        prev?.spot.row === spot?.row && prev?.spot.seat === spot?.seat && prev?.key === selected
          ? prev
          : spot && selected
            ? { key: selected, spot }
            : null,
      );
      document.body.style.cursor = spot ? "pointer" : "";
      if (e) requestAnimationFrame(() => placeSeatTip(e));
    },
    [placeSeatTip, selected],
  );
  const hoverId = hoverSeat ? seatId(hoverSeat.row, hoverSeat.seat) : null;
  const seatDetail = useMemo<SeatDetail | null>(
    () =>
      seatMode && selected && spots.length && view.mode !== "home"
        ? {
            key: selected,
            seats: spots,
            state: seatState,
            hovered: hoverId,
            onHover: onSeatHover,
            onPick: (s) => pickSeatRef.current(s),
          }
        : null,
    [seatMode, selected, spots, seatState, hoverId, onSeatHover, view.mode],
  );
  const pickSeatRef = useRef(pickSeat);
  useEffect(() => {
    pickSeatRef.current = pickSeat;
  });

  // ---------- pratinjau pandangan (kamera kedua) ----------
  const previewCanvas = useRef<HTMLCanvasElement>(null);
  const previewSpot = seatMode ? (hoverSeat ?? focusSeat) : null;
  const rawPose = useMemo<SeatPose | null>(() => {
    if (!layout || !selected || !webgl || view.mode === "seat") return null;
    if (seatMode) return previewSpot ? seatEyePose(layout, previewSpot) : null;
    const section = buildSections(layout).find((s) => s.key === selected);
    return section ? seatViewpoint(layout, section) : null;
  }, [layout, selected, webgl, view.mode, seatMode, previewSpot]);
  const previewPose = useDebounced(rawPose, 150);
  const previewLabel = selected
    ? previewSpot
      ? ts("viewFrom", { section: selected, row: previewSpot.row, seat: previewSpot.seat })
      : ts("viewFromSection", { section: selected })
    : "";
  const openFullscreen = () => {
    if (!selected) return;
    if (seatMode && previewSpot) {
      setFocusSeat(previewSpot);
      setView({ mode: "seat", key: selected, eye: previewSpot });
    } else setView({ mode: "seat", key: selected });
  };
  const fullscreenSeat = view.mode === "seat" && view.eye ? focusSeat : null;
  // penanda "Kamu di sini" di kursi yang sedang dipilih
  const marker = useMemo(
    () => (focusSeat ? { spot: { x: focusSeat.x, y: focusSeat.y, z: focusSeat.z }, label: ts("youAreHere") } : null),
    [focusSeat, ts],
  );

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
    [placeTip],
  );

  return (
    <div className="venue-theme flex h-dvh flex-col bg-background text-foreground">
      <header className="flex items-center gap-3 border-b border-border px-3 py-2 sm:px-5">
        <Link
          href={`/concerts/${concertId}`}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-foreground/80 hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t("back")}
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold sm:text-base">
            {concert.data?.title ?? t("title")}
          </h1>
          {venue.data?.template && (
            <p className="truncate text-xs text-foreground/60">
              {venue.data.template.name}
            </p>
          )}
        </div>
        <Link
          href={listHref}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground/90 hover:bg-muted"
        >
          <List className="h-4 w-4" />
          {t("listView")}
        </Link>
      </header>
      <main className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        {loading ? (
          <LoadingState
            label={t("loading")}
            className="h-full w-full justify-center text-foreground"
          />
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
            <div
              ref={stageRef}
              className="relative min-h-0 flex-1 overflow-hidden"
              onPointerLeave={() => onHover(null)}
            >
              {webgl ? (
                <StadiumScene
                  view={view}
                  layout={layout}
                  title={concert.data.title}
                  info={info}
                  hovered={hovered}
                  selected={selected}
                  onHover={onHover}
                  onMove={placeTip}
                  onSelect={select}
                  seatDetail={seatDetail}
                  board={board}
                  concert={concertMode}
                  reducedMotion={reducedMotion}
                  quality={quality}
                  onQualityDrop={dropQuality}
                  onFps={showFps ? setFps : undefined}
                  marker={marker}
                  preview={previewPose}
                  previewCanvas={previewCanvas}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 overflow-y-auto p-4">
                  <p role="status" className="max-w-md text-center text-xs text-foreground/70">
                    {t("noWebgl")}
                  </p>
                  <div className="w-full max-w-2xl">
                    <VenueMap2D
                      layout={layout}
                      paint={(k) => sectionPaint(info.get(k))}
                      selected={selected}
                      onSelect={select}
                      showLabels
                      ariaLabel={t("map2d")}
                    />
                  </div>
                </div>
              )}
              <SectionTooltip
                ref={tipRef}
                info={hovered && !hoverSeat ? info.get(hovered) : undefined}
                area={hovered ? areas.get(hovered) : undefined}
              />
              <SeatTooltip
                ref={seatTipRef}
                seat={hoverSeat && selected ? { section: selected, row: hoverSeat.row, seat: hoverSeat.seat } : null}
                state={hoverSeat ? seatState(hoverSeat.row, hoverSeat.seat) : undefined}
                price={selectedInfo?.category?.price}
              />
              {/* atas: breadcrumb (kiri), Mode konser + tampilan penuh (kanan) */}
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap">
                <div className="pointer-events-auto w-full min-w-0 sm:w-auto">
                  <VenueBreadcrumb
                    section={selected}
                    seat={focusSeat}
                    onAll={clear}
                    onSection={() => {
                      setFocusAt(null);
                      if (selected) setView({ mode: "focus", key: selected });
                    }}
                  />
                </div>
                {webgl && (
                  <div className="pointer-events-auto ml-auto flex shrink-0 items-start gap-2">
                    {showFps && fps !== null && (
                      <p className="rounded-md bg-black/60 px-2 py-1.5 font-mono text-[11px] text-white">
                        {`${fps} fps / ${quality}`}
                      </p>
                    )}
                    <ConcertToggle on={concertMode} onChange={setConcertMode} />
                    {view.mode !== "home" && (
                      <button
                        type="button"
                        onClick={clear}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-background shadow-sm px-3 py-2 text-xs font-medium text-foreground backdrop-blur hover:bg-background"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span className="sr-only sm:not-sr-only">{t("overview")}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              {holdRanOut && (
                <p
                  role="alert"
                  className="absolute left-1/2 top-16 z-10 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 rounded-xl border border-destructive/40 bg-background shadow-sm px-3 py-2 text-center text-xs text-foreground"
                >
                  {ts("holdExpiredReturn")}
                </p>
              )}
              {view.mode === "seat" && (
                <p className="pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 whitespace-nowrap sm:top-16 rounded-full bg-background shadow-sm px-4 py-1.5 text-sm font-semibold text-foreground backdrop-blur">
                  {fullscreenSeat
                    ? ts("seatTitle", { section: view.key, row: fullscreenSeat.row, seat: fullscreenSeat.seat })
                    : ts("viewFromSection", { section: view.key })}
                </p>
              )}
              {/* bawah: bar info kursi, atau tombol kembali dari pandangan section */}
              {focusSeat && selected ? (
                <div className="absolute inset-x-3 bottom-3 z-10 mx-auto max-w-3xl lg:right-48">
                  <SeatInfoBar
                    seat={{ section: selected, row: focusSeat.row, seat: focusSeat.seat }}
                    category={selectedInfo?.category?.name}
                    colorVar={tokenVar(selectedInfo?.token ?? null)}
                    price={selectedInfo?.category?.price}
                    distance={layout ? stageDistance(layout, focusSeat) : 0}
                    state={seatState(focusSeat.row, focusSeat.seat)}
                    pending={pending}
                    inSeatView={view.mode === "seat"}
                    onView={() => setView({ mode: "seat", key: selected, eye: focusSeat })}
                    onBack={() => setView({ mode: "focus", key: selected })}
                    onHold={() => toggleSeat(focusSeat)}
                    holdCount={toHold(focusSeat).length}
                    onUnpick={() => unpickSeat(focusSeat)}
                  />
                </div>
              ) : view.mode === "seat" ? (
                <div className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-md justify-center">
                  <button
                    type="button"
                    onClick={() => setView({ mode: "focus", key: view.key })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-background shadow-sm px-3 py-2 text-xs font-medium backdrop-blur hover:bg-background"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    {ts("backToMap")}
                  </button>
                </div>
              ) : (
                <StatusLegend className="absolute bottom-3 left-3 max-w-[calc(100%-8.5rem)] sm:max-w-[calc(100%-12rem)]" />
              )}
              <div
                className={cn(
                  "absolute bottom-3 right-3 w-24 rounded-xl bg-background shadow-sm p-1.5 backdrop-blur sm:w-40",
                  focusSeat && "hidden lg:block",
                  (!webgl || view.mode === "seat") && "hidden lg:hidden",
                )}
              >
                <VenueMap2D
                  layout={layout}
                  paint={(k) => sectionPaint(info.get(k))}
                  selected={selected}
                  onSelect={select}
                  ariaLabel={t("minimap")}
                />
              </div>
            </div>
            {selected && selectedInfo ? (
              <SectionDetail
                info={selectedInfo}
                area={areas.get(selected)}
                onClose={clear}
              >
                {seatMode ? (
                  <div className="mt-4 space-y-3">
                    <SeatLegend />
                    {!status.loaded && status.error === undefined && (
                      <p className="text-xs text-foreground/60">{ts("loading")}</p>
                    )}
                    {status.error !== undefined && (
                      <p role="alert" className="text-xs text-destructive">
                        {errorMessage(status.error)}
                      </p>
                    )}
                    {isBuyable(selectedInfo) && (
                      <>
                        <p className="text-xs text-foreground/70">{ts("hint")}</p>
                        <SeatJump
                          seats={spots}
                          value={focusSeat}
                          onChange={(row, seat) => {
                            const spot = spots.find((x) => x.row === row && x.seat === seat);
                            if (spot) setFocusSeat(spot);
                          }}
                        />
                        <QuantityPicker value={qty} max={MAX_PER_ORDER} onChange={setQty} />
                        <button
                          type="button"
                          onClick={pickBest}
                          disabled={pending || !status.loaded}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted disabled:opacity-40"
                        >
                          <Sparkles className="h-4 w-4" />
                          {ts("best", { n: qty })}
                        </button>
                      </>
                    )}
                    {webgl && previewPose && (
                      <SeatPreview
                        canvasRef={previewCanvas}
                        label={previewLabel}
                        onFullscreen={openFullscreen}
                      />
                    )}
                    {draft.length > 0 && selected && (
                      <SelectedSeats
                        seats={draft.map((d) => ({ section: selected, row: d.row, seat: d.seat }))}
                        title={ts("pickedTitle")}
                        onRemove={unpickSeat}
                        onFocus={(r) => {
                          const spot = spots.find((x) => x.row === r.row && x.seat === r.seat);
                          if (spot) setFocusSeat(spot);
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => void holdPicked()}
                          disabled={pending}
                          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-40"
                        >
                          <Lock className="h-4 w-4" />
                          {draft.length > 1 ? ts("holdMany", { n: draft.length }) : ts("hold")}
                        </button>
                      </SelectedSeats>
                    )}
                    <SelectedSeats
                      seats={mySeats}
                      seconds={left}
                      onRemove={(r) => void commitSeats(mySeats.filter((s) => !sameSeat(s, r)))}
                      onFocus={focusHeld}
                    >
                      {mySeats.length > 0 && (
                        <button
                          type="button"
                          onClick={proceedSeats}
                          disabled={pending || holdLost}
                          className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground hover:brightness-110 disabled:opacity-40"
                        >
                          {t("continue", {
                            price: formatIDR(Number(seatCategory?.price ?? 0) * mySeats.length),
                          })}
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      )}
                    </SelectedSeats>
                  </div>
                ) : (
                <div className="mt-4 space-y-3">
                  {isBuyable(selectedInfo) && (
                    <QuantityPicker
                      value={qty}
                      max={maxQty}
                      onChange={setQty}
                    />
                  )}
                  {isBuyable(selectedInfo) && (
                    <button
                      type="button"
                      onClick={proceed}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground hover:brightness-110"
                    >
                      {t("continue", {
                        price: formatIDR(
                          Number(selectedInfo.category?.price ?? 0) *
                            Math.min(qty, maxQty),
                        ),
                      })}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                  {!webgl ? null : view.mode === "seat" ? (
                    <button
                      type="button"
                      onClick={() => setView({ mode: "focus", key: selected })}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                      <Undo2 className="h-4 w-4" />
                      {t("leaveSeatView")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setView({ mode: "seat", key: selected })}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                      <Eye className="h-4 w-4" />
                      {t("seatView")}
                    </button>
                  )}
                  {webgl && previewPose && (
                    <SeatPreview
                      canvasRef={previewCanvas}
                      label={previewLabel}
                      onFullscreen={openFullscreen}
                    />
                  )}
                </div>
                )}
                <PriceLegend items={categories} className="mt-4 hidden lg:block" />
              </SectionDetail>
            ) : (
              <CategoryList
                items={categories}
                info={info}
                onPick={focusCategory}
              />
            )}
          </>
        ) : (
          <LoadingState
            label={t("toList")}
            className="h-full w-full justify-center text-foreground"
          />
        )}
      </main>
    </div>
  );
}
