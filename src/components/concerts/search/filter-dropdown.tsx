"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tombol filter ala LOKET: kapsul putih (radius 16px, border tipis, bayangan halus), ikon di kiri,
 * panah di kanan; biru muda saat terbuka / bernilai selain default.
 * Popup memakai posisi `fixed` dari posisi tombol supaya tidak terpotong baris filter yang
 * bisa digeser horizontal di layar kecil, dan selalu dijepit di dalam layar.
 * Selama popup terbuka halaman tidak bisa digulir (seperti menu LOKET) dan gulir di dalam daftar
 * tidak "bocor" ke halaman di belakangnya (`overscroll-contain`).
 */
export function FilterDropdown({
  icon: Icon,
  label,
  active,
  width = 256,
  align = "left",
  children,
}: {
  icon: LucideIcon;
  label: string;
  /** nilai bukan default → tombol tampil biru muda */
  active: boolean;
  /** lebar popup (px), dijepit ke lebar layar */
  width?: number;
  align?: "left" | "right";
  /** isi popup; menerima fungsi `close` */
  children: (close: () => void) => ReactNode;
}) {
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const popId = useId();
  const open = pos !== null;

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return null;
    const vw = document.documentElement.clientWidth;
    const w = Math.min(width, vw - 16);
    const ideal = align === "right" ? r.right - w : r.left;
    return { top: r.bottom + 8, left: Math.max(8, Math.min(ideal, vw - w - 8)), width: w };
  };

  const close = () => setPos(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !popRef.current?.contains(t)) setPos(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPos(null);
        btnRef.current?.focus();
      }
    };
    // ikut bergerak saat baris filter digeser / layar berubah; gulir di dalam popup sendiri diabaikan
    const onMove = (e: Event) => {
      if (e.target instanceof Node && popRef.current?.contains(e.target)) return;
      setPos(place());
    };
    // kunci gulir halaman selama terbuka; lebar scrollbar diganti padding supaya layout tidak bergeser
    const root = document.documentElement;
    const prev = { overflow: root.style.overflow, paddingRight: root.style.paddingRight };
    const gutter = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (gutter > 0) root.style.paddingRight = `${gutter}px`;
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
      root.style.overflow = prev.overflow;
      root.style.paddingRight = prev.paddingRight;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- place() hanya membaca ref & props terkini
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? popId : undefined}
        onClick={() => setPos(open ? null : place())}
        className={cn(
          "inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border px-4 text-sm font-medium shadow-sm transition-colors",
          open || active
            ? "border-info/30 bg-info-subtle text-info"
            : "border-border bg-background text-foreground hover:border-foreground/20"
        )}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        <span className="whitespace-nowrap">{label}</span>
        {open ? <ChevronUp className="size-4 shrink-0" aria-hidden /> : <ChevronDown className="size-4 shrink-0" aria-hidden />}
      </button>
      {pos && (
        <div
          ref={popRef}
          id={popId}
          style={{ top: pos.top, left: pos.left, width: pos.width }}
          className="fixed z-50 max-h-[min(26rem,calc(100vh-6rem))] overflow-y-auto overscroll-contain rounded-xl border border-border bg-background p-2 shadow-lg shadow-foreground/10"
        >
          {children(close)}
        </div>
      )}
    </>
  );
}

/** Satu pilihan di popup: ikon opsional di kiri, teks biru + titik di kanan saat terpilih. */
export function FilterOption({
  selected,
  onSelect,
  icon,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
        selected ? "font-semibold text-info" : "text-foreground"
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {selected && <span className="size-2 shrink-0 rounded-full bg-info" aria-hidden />}
    </button>
  );
}
