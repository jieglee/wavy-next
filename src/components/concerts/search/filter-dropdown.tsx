"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Tombol filter ala LOKET: kapsul putih (radius 16px, border tipis, bayangan halus), ikon di kiri,
 * panah di kanan; biru muda saat terbuka / bernilai selain default.
 * Popup memakai posisi `fixed` dari posisi tombol supaya tidak terpotong baris filter yang
 * bisa digeser horizontal di layar kecil, dan selalu dijepit di dalam layar.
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
    // ikut bergerak saat halaman / baris filter digulir
    const onMove = () => setPos(place());
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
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
          className="fixed z-50 max-h-[min(26rem,calc(100vh-6rem))] overflow-y-auto rounded-2xl border border-border bg-background p-2 shadow-lg"
        >
          {children(close)}
        </div>
      )}
    </>
  );
}

/** Satu pilihan di popup: teks biru + titik di kanan saat terpilih. */
export function FilterOption({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted",
        selected ? "font-semibold text-info" : "text-foreground"
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
      {selected && <span className="size-2 shrink-0 rounded-full bg-info" aria-hidden />}
    </button>
  );
}
