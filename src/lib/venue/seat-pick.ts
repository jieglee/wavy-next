import type { SeatSpot } from "./seats";

// Logika pilih kursi tanpa three.js (dipakai panel & diuji terpisah).

/** Resolusi jendela pratinjau (rendah sengaja: ringan, dirender ulang hanya saat pose berubah). */
export const PREVIEW_W = 320;
export const PREVIEW_H = 180;

/** picked = dipilih tapi belum ditahan; selected = sedang kamu tahan. */
export type SeatState = "available" | "held" | "sold" | "picked" | "selected";

export const seatId = (row: number, seat: number) => `${row}-${seat}`;

/**
 * "Pilihkan kursi terbaik": n kursi bersebelahan dalam satu baris yang masih tersedia.
 * Baris terdepan lebih dulu; di dalam baris, blok yang paling dekat ke tengah baris.
 */
export function bestAdjacentSeats(
  seats: SeatSpot[],
  unavailable: Set<string>,
  n: number,
): SeatSpot[] | null {
  if (n < 1) return null;
  const rows = new Map<number, SeatSpot[]>();
  for (const s of seats) {
    const list = rows.get(s.row) ?? [];
    list.push(s);
    rows.set(s.row, list);
  }
  const order = [...rows.keys()].sort((a, b) => a - b);
  for (const r of order) {
    const list = rows.get(r)!.sort((a, b) => a.seat - b.seat);
    const centre = (list.length - 1) / 2;
    let best: { at: number; dist: number } | null = null;
    for (let i = 0; i + n <= list.length; i++) {
      const block = list.slice(i, i + n);
      if (block.some((s) => unavailable.has(seatId(s.row, s.seat)))) continue;
      const dist = Math.abs(i + (n - 1) / 2 - centre);
      if (!best || dist < best.dist) best = { at: i, dist };
    }
    if (best) return list.slice(best.at, best.at + n);
  }
  return null;
}

/** Sisa waktu (detik) sampai `expiresAt`, minimal 0. */
export const secondsLeft = (expiresAt: string | null, now: number) =>
  expiresAt ? Math.max(0, Math.floor((new Date(expiresAt).getTime() - now) / 1000)) : 0;

export const formatCountdown = (sec: number) =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
