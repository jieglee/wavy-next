"use client";

// Warna stadion 3D diambil dari token CSS (DESIGN §2) saat runtime — tidak ada hex di kode.
// three.js butuh nilai warna nyata, jadi token dibaca lewat getComputedStyle (var() sudah ter-resolve).

const TOKENS = [
  "primary",
  "primary-glow",
  "stage",
  "info",
  "success",
  "warning",
  "chart-3",
  "muted-foreground",
  "foreground",
  "background",
  "venue-1",
  "venue-2",
  "venue-3",
  "venue-4",
  "venue-5",
  "venue-6",
  "venue-sky",
  "venue-haze",
  "venue-backdrop-top",
  "venue-backdrop-mid",
  "venue-backdrop-bottom",
  "venue-glow-pink",
  "venue-glow-blue",
  "venue-ground",
  "venue-grass",
  "venue-grass-dark",
  "venue-grass-light",
  "venue-tree",
  "venue-tree-dark",
  "venue-conifer",
  "venue-hedge",
  "venue-water",
  "venue-trunk",
  "venue-plaza",
  "venue-asphalt",
  "venue-lamp",
] as const;

export type VenueToken = (typeof TOKENS)[number];
export type VenuePalette = Record<VenueToken, string>;

export function readVenuePalette(
  el: Element = document.documentElement,
): VenuePalette {
  const style = getComputedStyle(el);
  return Object.fromEntries(
    TOKENS.map((t) => [t, style.getPropertyValue(`--${t}`).trim()]),
  ) as VenuePalette;
}

/** Warna per kategori (urutan tetap mengikuti urutan kategori dari API): pink, merah, oranye, kuning, toska, ungu. */
export const CATEGORY_TOKENS: VenueToken[] = [
  "venue-1",
  "venue-2",
  "venue-3",
  "venue-4",
  "venue-5",
  "venue-6",
];

export const categoryToken = (index: number): VenueToken =>
  CATEGORY_TOKENS[index % CATEGORY_TOKENS.length];
