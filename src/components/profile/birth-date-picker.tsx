"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type View = "year" | "month" | "day";
const YEARS_PER_PAGE = 12;
const POPUP_W = 320;
const GAP = 8;

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (s: string) => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null;
};
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

/**
 * Date picker tanggal lahir bergaya LOKET: klik -> grid tahun (panah untuk pindah rentang 12 tahun)
 * -> grid bulan Januari–Desember -> kalender tanggal (panah bulan sebelum/berikut). Nilai & tampilan: YYYY-MM-DD.
 * Bukan native <input type="date">. `min`/`max` (YYYY-MM-DD) membatasi tahun, bulan, dan tanggal yang bisa dipilih.
 * Popup dirender lewat portal (position fixed) supaya tidak terpotong kartu ber-`overflow-hidden` atau tertimpa kartu
 * lain; posisinya mengikuti tombol saat scroll/resize dan membuka ke atas kalau ruang di bawah tidak cukup.
 */
export function BirthDatePicker({
  id,
  value,
  onChange,
  min,
  max,
  invalid,
  describedBy,
  variant = "line",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min: string;
  max: string;
  invalid?: boolean;
  describedBy?: string;
  /** line = garis bawah (form lama); box = kotak bulat + tanggal panjang (Profil dasbor akun) */
  variant?: "line" | "box";
}) {
  const t = useTranslations("Profile.personal.picker");
  const locale = useLocale();
  const tag = locale === "en" ? "en-GB" : "id-ID";
  const lo = parse(min)!;
  const hi = parse(max)!;
  const selected = parse(value);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("year");
  // tahun/bulan yang sedang ditampilkan (bukan nilai terpilih)
  const [year, setYear] = useState(selected?.y ?? hi.y - 20);
  const [month, setMonth] = useState(selected?.m ?? 0);
  const [pageStart, setPageStart] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<CSSProperties | null>(null);
  // class tema (.dark / .account-theme) dari leluhur tombol, supaya popup di portal tetap ikut tema dasbor
  const [themeClass, setThemeClass] = useState("");

  const place = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPUP_W, vw - 2 * GAP);
    const left = Math.min(Math.max(GAP, r.left), vw - width - GAP);
    const h = popupRef.current?.offsetHeight ?? 360;
    const below = vh - r.bottom - GAP;
    const up = below < h + GAP && r.top - GAP > below;
    setPos(up ? { left, width, bottom: vh - r.top + GAP } : { left, width, top: r.bottom + GAP });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, view, place]);

  const pageOf = (y: number) => lo.y + Math.floor((y - lo.y) / YEARS_PER_PAGE) * YEARS_PER_PAGE;

  function openPicker() {
    const y = selected?.y ?? hi.y - 20;
    setYear(y);
    setMonth(selected?.m ?? 0);
    setPageStart(pageOf(y));
    setView("year");
    const el = triggerRef.current;
    setThemeClass([el?.closest(".dark") ? "dark" : "", el?.closest(".account-theme") ? "account-theme" : ""].join(" ").trim());
    setPos(null);
    setOpen(true);
  }

  function close(focusTrigger = true) {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }

  // klik di luar / Escape menutup popup
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const monthName = (m: number, style: "long" | "short") =>
    new Intl.DateTimeFormat(tag, { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2000, m, 1)));
  // Minggu pertama (2023-01-01 = Minggu)
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2023, 0, 1 + i)))
  );

  const monthOutOfRange = (y: number, m: number) => y * 12 + m < lo.y * 12 + lo.m || y * 12 + m > hi.y * 12 + hi.m;
  const dayOutOfRange = (y: number, m: number, d: number) => {
    const v = iso(y, m, d);
    return v < min || v > max;
  };

  const navBtn = "flex h-8 w-8 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent";
  const cell = (active: boolean) =>
    cn(
      "rounded-lg text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30",
      active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
    );

  let header: { label: string; onLabel?: () => void; prev: () => void; next: () => void; prevOff: boolean; nextOff: boolean };
  if (view === "year") {
    header = {
      label: `${pageStart} – ${pageStart + YEARS_PER_PAGE - 1}`,
      prev: () => setPageStart((p) => p - YEARS_PER_PAGE),
      next: () => setPageStart((p) => p + YEARS_PER_PAGE),
      prevOff: pageStart <= lo.y,
      nextOff: pageStart + YEARS_PER_PAGE > hi.y,
    };
  } else if (view === "month") {
    header = {
      label: String(year),
      onLabel: () => {
        setPageStart(pageOf(year));
        setView("year");
      },
      prev: () => setYear((y) => y - 1),
      next: () => setYear((y) => y + 1),
      prevOff: year <= lo.y,
      nextOff: year >= hi.y,
    };
  } else {
    const shift = (delta: number) => {
      const n = year * 12 + month + delta;
      setYear(Math.floor(n / 12));
      setMonth(n % 12);
    };
    header = {
      label: `${monthName(month, "long")} ${year}`,
      onLabel: () => setView("month"),
      prev: () => shift(-1),
      next: () => shift(1),
      prevOff: year * 12 + month - 1 < lo.y * 12 + lo.m,
      nextOff: year * 12 + month + 1 > hi.y * 12 + hi.m,
    };
  }

  const lead = new Date(year, month, 1).getDay();

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        onClick={() => (open ? close(false) : openPicker())}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={describedBy}
        className={cn(
          variant === "box"
            ? "flex h-10 w-full items-center justify-between gap-2 rounded-[10px] border bg-background px-3 text-left text-[14px] outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15"
            : "flex w-full items-center justify-between gap-2 border-0 border-b bg-transparent px-0 py-2 text-left font-mono text-sm outline-none transition-colors focus-visible:border-primary sm:text-base",
          invalid ? "border-destructive" : open ? "border-primary" : "border-input",
          value ? "text-foreground" : "text-muted-foreground/70"
        )}
      >
        <span>
          {value && variant === "box" && selected
            ? new Intl.DateTimeFormat(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
                new Date(Date.UTC(selected.y, selected.m, selected.d))
              )
            : value || t("placeholder")}
        </span>
        <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            aria-label={t("dialog")}
            style={pos ?? { top: 0, left: 0, width: POPUP_W, visibility: "hidden" }}
            className={cn(themeClass, "fixed z-[70] rounded-xl border border-border bg-popover p-3 text-foreground shadow-xl shadow-foreground/10")}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <button type="button" onClick={header.prev} disabled={header.prevOff} aria-label={t(`prev.${view}`)} className={navBtn}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              {header.onLabel ? (
                <button
                  type="button"
                  onClick={header.onLabel}
                  className="rounded-lg px-2 py-1 text-sm font-bold text-foreground hover:bg-muted"
                  aria-label={t(view === "month" ? "pickYear" : "pickMonth")}
                >
                  {header.label}
                </button>
              ) : (
                <span className="text-sm font-bold text-foreground" aria-live="polite">
                  {header.label}
                </span>
              )}
              <button type="button" onClick={header.next} disabled={header.nextOff} aria-label={t(`next.${view}`)} className={navBtn}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {view === "year" && (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: YEARS_PER_PAGE }, (_, i) => pageStart + i).map((y) => (
                  <button
                    key={y}
                    type="button"
                    disabled={y < lo.y || y > hi.y}
                    aria-pressed={selected?.y === y}
                    onClick={() => {
                      setYear(y);
                      setView("month");
                    }}
                    className={cn(cell(selected?.y === y), "py-2.5 font-mono")}
                  >
                    {y}
                  </button>
                ))}
              </div>
            )}

            {view === "month" && (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 12 }, (_, m) => (
                  <button
                    key={m}
                    type="button"
                    disabled={monthOutOfRange(year, m)}
                    aria-pressed={selected?.y === year && selected.m === m}
                    aria-label={`${monthName(m, "long")} ${year}`}
                    onClick={() => {
                      setMonth(m);
                      setView("day");
                    }}
                    className={cn(cell(selected?.y === year && selected.m === m), "py-2.5")}
                  >
                    {monthName(m, "short")}
                  </button>
                ))}
              </div>
            )}

            {view === "day" && (
              <div>
                <div className="mb-1 grid grid-cols-7 gap-1">
                  {weekdays.map((w) => (
                    <span key={w} className="py-1 text-center font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {w}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: lead }, (_, i) => (
                    <span key={`lead-${i}`} aria-hidden />
                  ))}
                  {Array.from({ length: daysIn(year, month) }, (_, i) => i + 1).map((d) => {
                    const v = iso(year, month, d);
                    const active = value === v;
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={dayOutOfRange(year, month, d)}
                        aria-pressed={active}
                        aria-label={v}
                        onClick={() => {
                          onChange(v);
                          close();
                        }}
                        className={cn(cell(active), "aspect-square font-mono", v === max && !active && "ring-1 ring-inset ring-primary/40")}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
