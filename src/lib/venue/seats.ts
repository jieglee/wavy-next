// Kursi bernomor per section, dihitung dari layout template (DATA). Modul murni tanpa dependensi.
// SALINAN IDENTIK ada di wavy-backend src/modules/venue/venue.seats.ts (web memakai posisi 3D-nya, backend memakai
// jumlah kursi per baris untuk membuat baris event_seats). Ubah keduanya bersamaan: nomor kursi harus sama.
//
// Tribun: baris 1 = paling dekat lapangan; tiap baris berada di tengah pita radialnya; kursi dibagi rata di
// sepanjang busur (jarak SEAT_PITCH meter, dengan margin di kedua ujung section). Nomor 1 di ujung sudut awal.
// Floor: baris sejajar panggung, baris 1 paling dekat panggung; kursi berjarak SEAT_PITCH, baris berjarak ROW_PITCH.

export const SEAT_PITCH = 0.8;
export const ROW_PITCH = 1.1;
const EDGE = 0.6; // margin ujung section (meter) supaya kursi section bersebelahan tidak menempel

type Tier = { prefix: string; sections: number; rows: number; gap: number; depth: number; base: number; rise: number; skip_arc: number };
type Floor = { key: string; x: number; z: number; w: number; d: number };
export type SeatLayout = { rx: number; rz: number; stage: { angle: number }; tiers: Tier[]; floor: Floor[] };

export type SeatSpot = {
  row: number;
  seat: number;
  /** posisi permukaan kursi (meter) */
  x: number;
  y: number;
  z: number;
  /** rotasi Y supaya kursi menghadap ke tengah / panggung */
  rotY: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const pointAt = (l: SeatLayout, a: number, off: number) => ({ x: (l.rx + off) * Math.cos(a), z: (l.rz + off) * Math.sin(a) });

/** Panjang busur elips (rx+off, rz+off) dari a0 ke a1 (integrasi numerik tetap 48 langkah: hasil deterministik). */
function arcLength(l: SeatLayout, a0: number, a1: number, off: number) {
  let len = 0;
  let prev = pointAt(l, a0, off);
  for (let i = 1; i <= 48; i++) {
    const p = pointAt(l, a0 + ((a1 - a0) * i) / 48, off);
    len += Math.hypot(p.x - prev.x, p.z - prev.z);
    prev = p;
  }
  return len;
}

/** Sudut pada busur yang jaraknya `target` meter dari a0 (dicari dengan langkah tetap 96). */
function angleAtDistance(l: SeatLayout, a0: number, a1: number, off: number, target: number) {
  let len = 0;
  let prev = pointAt(l, a0, off);
  for (let i = 1; i <= 96; i++) {
    const a = a0 + ((a1 - a0) * i) / 96;
    const p = pointAt(l, a, off);
    const seg = Math.hypot(p.x - prev.x, p.z - prev.z);
    if (len + seg >= target) {
      const f = seg > 0 ? (target - len) / seg : 0;
      return a - ((a1 - a0) / 96) * (1 - f);
    }
    len += seg;
    prev = p;
  }
  return a1;
}

type SectionRef =
  | { kind: "tier"; tier: Tier; a0: number; a1: number; inner: number }
  | { kind: "floor"; block: Floor };

function findSection(l: SeatLayout, key: string): SectionRef | null {
  let edge = 0;
  const stage = rad(l.stage.angle);
  for (const t of l.tiers) {
    const inner = edge + t.gap;
    edge = inner + t.depth;
    if (!key.startsWith(t.prefix)) continue;
    const n = Number(key.slice(t.prefix.length));
    if (!Number.isInteger(n) || n < 1 || n > t.sections || `${t.prefix}${n}` !== key) continue;
    const skip = rad(t.skip_arc);
    const step = (2 * Math.PI - skip) / t.sections;
    const a0 = stage + skip / 2 + (n - 1) * step;
    return { kind: "tier", tier: t, a0, a1: a0 + step, inner };
  }
  const block = l.floor.find((b) => b.key === key);
  return block ? { kind: "floor", block } : null;
}

/** Semua kursi section `key` (kosong bila key tidak ada di layout). Urut baris lalu nomor kursi. */
export function sectionSeats(l: SeatLayout, key: string): SeatSpot[] {
  const s = findSection(l, key);
  if (!s) return [];
  const out: SeatSpot[] = [];
  if (s.kind === "tier") {
    const { tier: t, a0, a1, inner } = s;
    const rowDepth = t.depth / t.rows;
    for (let r = 0; r < t.rows; r++) {
      const local = (r + 0.5) * rowDepth;
      const off = inner + local;
      const len = arcLength(l, a0, a1, off);
      const count = Math.max(1, Math.floor((len - 2 * EDGE) / SEAT_PITCH));
      const used = count * SEAT_PITCH;
      const start = (len - used) / 2 + SEAT_PITCH / 2;
      for (let i = 0; i < count; i++) {
        const a = angleAtDistance(l, a0, a1, off, start + i * SEAT_PITCH);
        const p = pointAt(l, a, off);
        // menghadap ke pusat lapangan
        out.push({ row: r + 1, seat: i + 1, x: p.x, y: t.base + local * t.rise, z: p.z, rotY: Math.atan2(p.x, p.z) + Math.PI });
      }
    }
    return out;
  }
  const b = s.block;
  const stage = rad(l.stage.angle);
  const sx = Math.cos(stage);
  const sz = Math.sin(stage);
  // baris sejajar panggung: sumbu "depan-belakang" = arah dominan ke panggung
  const alongX = Math.abs(sx) >= Math.abs(sz);
  const depthLen = alongX ? b.w : b.d;
  const widthLen = alongX ? b.d : b.w;
  const rows = Math.max(1, Math.floor((depthLen - EDGE) / ROW_PITCH));
  const perRow = Math.max(1, Math.floor((widthLen - 2 * EDGE) / SEAT_PITCH));
  // baris 1 di sisi yang paling dekat panggung
  const toward = alongX ? Math.sign(sx) || -1 : Math.sign(sz) || -1;
  const rowStart = (rows * ROW_PITCH) / 2 - ROW_PITCH / 2;
  const seatStart = -((perRow - 1) * SEAT_PITCH) / 2;
  const rotY = alongX ? (toward < 0 ? -Math.PI / 2 : Math.PI / 2) : toward < 0 ? Math.PI : 0;
  for (let r = 0; r < rows; r++) {
    const depthOff = toward * (rowStart - r * ROW_PITCH);
    for (let i = 0; i < perRow; i++) {
      const w = seatStart + i * SEAT_PITCH;
      out.push({
        row: r + 1,
        seat: i + 1,
        x: b.x + (alongX ? depthOff : w),
        y: 0.25,
        z: b.z + (alongX ? w : depthOff),
        rotY,
      });
    }
  }
  return out;
}

/** Jumlah kursi section (dipakai backend untuk kuota kategori seat). */
export const sectionSeatCount = (l: SeatLayout, key: string) => sectionSeats(l, key).length;

/** Label kursi untuk tiket/scan: "A3 · Baris 2 · Kursi 14" dibangun klien dari ketiga nilai ini. */
export type SeatRef = { section: string; row: number; seat: number };
