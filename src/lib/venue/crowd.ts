import type { SectionInfo } from "./sections";

// Suasana konser (modul murni, diuji terpisah): seberapa penuh section digambar sebagai lautan lightstick.
// Kursi bernomor memakai status kursi nyata; section lain memakai sisa kuota kategorinya. Section yang tidak dijual
// untuk event ini tetap diisi penonton (latar), supaya stadion terlihat hidup tanpa mengubah apa yang bisa dibeli.

/** Kepadatan penonton 0..1 untuk section yang bukan kursi bernomor. */
export function crowdDensity(info: SectionInfo | undefined): number {
  if (!info || info.status === "unmapped" || info.status === "offsale") return 0.72;
  if (info.status === "soldout") return 1;
  const c = info.category;
  if (!c || c.quota <= 0) return 0.6;
  const sold = Math.min(1, Math.max(0, 1 - c.remaining / c.quota));
  // minimal setengah terisi: section yang masih dijual tetap terasa ramai; kursi kosong tetap tampil berwarna kategori
  return 0.5 + 0.45 * sold;
}

/** Hash deterministik 0..1 per kursi (tanpa Math.random: tampilan sama tiap render & tiap pengunjung). */
export function seatHash(section: string, row: number, seat: number): number {
  let h = 2166136261;
  const s = `${section}|${row}|${seat}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** Kursi section non-bernomor yang "terisi" penonton untuk kepadatan `density`. */
export const isCrowded = (section: string, row: number, seat: number, density: number) =>
  seatHash(section, row, seat) < density;
