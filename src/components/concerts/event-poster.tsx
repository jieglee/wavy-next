"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type PosterSize = "sm" | "md" | "lg";

const TITLE_CLS: Record<Exclude<PosterSize, "sm">, string> = {
  md: "line-clamp-3 text-base sm:text-lg",
  lg: "line-clamp-2 text-2xl sm:text-4xl",
};

const initials = (title: string) =>
  title
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w))
    .slice(0, 2)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0] ?? "")
    .join("")
    .toUpperCase();

/**
 * Poster pengganti saat event tidak punya gambar (DESIGN §2.5): gradient token
 * `stage` → `primary-glow` + judul event. Ukuran `sm` (thumbnail kecil) hanya memuat inisial.
 */
export function PosterFallback({ title, size = "md", className }: { title: string; size?: PosterSize; className?: string }) {
  return (
    <div
      role="img"
      aria-label={title}
      className={cn(
        "flex h-full w-full overflow-hidden bg-linear-to-br from-stage to-primary-glow",
        size === "sm" ? "items-center justify-center" : "items-end p-3 sm:p-4",
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          "min-w-0 font-display font-bold leading-tight tracking-tight text-primary-foreground",
          size === "sm" ? "text-xs" : TITLE_CLS[size]
        )}
      >
        {size === "sm" ? initials(title) : title}
      </span>
    </div>
  );
}

/**
 * Poster/banner event. `src` kosong atau gagal dimuat → PosterFallback.
 * `className` dipakai di elemen akar (img atau fallback), jadi posisi/ukuran/hover tetap sama.
 * `fallbackClassName` ditambahkan hanya pada fallback (mis. posisi judul).
 */
export function EventPoster({
  src,
  title,
  alt,
  size = "md",
  className,
  fallbackClassName,
  loading = "lazy",
}: {
  src?: string | null;
  title: string;
  alt?: string;
  size?: PosterSize;
  className?: string;
  fallbackClassName?: string;
  loading?: "lazy" | "eager";
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // Gambar dari HTML server bisa gagal sebelum React terhidrasi, jadi onError tidak terpanggil.
  // Saat elemen terpasang, cek apakah gambar sudah selesai tapi rusak (naturalWidth 0).
  const checkBroken = useCallback(
    (el: HTMLImageElement | null) => {
      if (el && src && el.complete && el.naturalWidth === 0) setFailedSrc(src);
    },
    [src]
  );
  if (!src || failedSrc === src) return <PosterFallback title={title} size={size} className={cn(className, fallbackClassName)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={checkBroken} src={src} alt={alt ?? title} loading={loading} onError={() => setFailedSrc(src)} className={className} />
  );
}

/** Rasio gambar boleh beda sejauh ini dari bingkai sebelum dianggap "tidak cocok" (crop maks ±13%). */
const COVER_TOLERANCE = Math.log(1.15);
const distance = (imageRatio: number, frameRatio: number) => Math.abs(Math.log(imageRatio / frameRatio));

/**
 * Pilih gambar event (poster portrait / banner landscape) untuk bingkai dengan rasio `ratio` (lebar/tinggi).
 * Urutan awal ikut orientasi bingkai (landscape → banner dulu), lalu rasio asli gambar diukur di browser:
 * yang paling dekat dengan bingkai dipakai. `fit` = "cover" hanya kalau potongannya kecil; selain itu
 * "contain" (gambar utuh), termasuk sebelum rasio diketahui supaya tidak pernah terpotong.
 * Contoh: admin mengisi kolom poster dengan gambar landscape → kartu portrait tetap menampilkan utuh.
 */
export function useEventImage(poster: string | null | undefined, banner: string | null | undefined, ratio: number) {
  const candidates = useMemo(() => {
    const ordered = ratio >= 1 ? [banner, poster] : [poster, banner];
    return [...new Set(ordered.map((s) => s?.trim()).filter((s): s is string => !!s))];
  }, [poster, banner, ratio]);
  // src → rasio asli (lebar/tinggi); 0 = gagal dimuat
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const record = useCallback((src: string, value: number) => {
    setRatios((r) => (r[src] === value ? r : { ...r, [src]: value }));
  }, []);

  const usable = candidates.filter((s) => ratios[s] !== 0);
  const measured = usable.filter((s) => ratios[s] > 0);
  const best = measured.length
    ? measured.reduce((a, b) => (distance(ratios[b], ratio) < distance(ratios[a], ratio) ? b : a))
    : undefined;
  const src = best ?? usable[0] ?? null;
  const fits = src !== null && ratios[src] > 0 && distance(ratios[src], ratio) <= COVER_TOLERANCE;
  // gambar terpilih tidak pas: ukur kandidat lain (di luar layar) — mungkin ada yang lebih cocok
  const unmeasured = src && ratios[src] > 0 && !fits ? usable.filter((s) => ratios[s] === undefined) : [];
  const unmeasuredKey = unmeasured.join("\n");

  useEffect(() => {
    if (!unmeasuredKey) return;
    const probes = unmeasuredKey.split("\n").map((s) => {
      const probe = new Image();
      probe.onload = () => record(s, probe.naturalWidth / probe.naturalHeight || 0);
      probe.onerror = () => record(s, 0);
      probe.src = s;
      return probe;
    });
    return () => probes.forEach((p) => (p.onload = p.onerror = null));
  }, [unmeasuredKey, record]);

  const measure = useCallback(
    (el: HTMLImageElement | null) => {
      // gambar dari HTML server bisa selesai sebelum hidrasi (onLoad/onError tidak terpanggil)
      if (!el || !src || !el.complete) return;
      record(src, el.naturalWidth ? el.naturalWidth / el.naturalHeight : 0);
    },
    [src, record]
  );
  const imgProps = {
    ref: measure,
    onLoad: (e: React.SyntheticEvent<HTMLImageElement>) => measure(e.currentTarget),
    onError: () => src && record(src, 0),
  };
  return { src, fit: (fits ? "cover" : "contain") as "cover" | "contain", imgProps };
}

/**
 * Gambar event dalam bingkai (DESIGN §2.5): memilih poster/banner sesuai rasio bingkai (`ratio`) dan
 * tidak pernah memotong gambar yang orientasinya beda — gambar utuh di atas latar blur gambar yang sama.
 * Mengisi induknya (`absolute inset-0`), jadi induk harus `relative` dan punya ukuran.
 * Tanpa gambar / semua gagal → PosterFallback.
 */
export function EventArtwork({
  poster,
  banner,
  title,
  ratio,
  alt,
  size = "md",
  loading = "lazy",
  className,
  imgClassName,
}: {
  poster?: string | null;
  banner?: string | null;
  title: string;
  /** rasio bingkai, lebar/tinggi (mis. 4/5 untuk kartu portrait, 16/9 untuk banner) */
  ratio: number;
  alt?: string;
  size?: PosterSize;
  loading?: "lazy" | "eager";
  className?: string;
  /** kelas tambahan untuk gambar utama (mis. efek hover) */
  imgClassName?: string;
}) {
  const { src, fit, imgProps } = useEventImage(poster, banner, ratio);
  if (!src) return <PosterFallback title={title} size={size} className={cn("absolute inset-0", className)} />;
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)} data-fit={fit}>
      {fit === "contain" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          aria-hidden
          loading={loading}
          className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-70 blur-2xl"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        {...imgProps}
        src={src}
        alt={alt ?? title}
        loading={loading}
        className={cn("absolute inset-0 h-full w-full", fit === "cover" ? "object-cover" : "object-contain", imgClassName)}
      />
    </div>
  );
}
