// Dipakai proxy dan client: tanpa dependensi browser selain atob.
// Sesi mode staff (petugas gate) di web, terpisah dari sesi pelanggan & Backstage. Isi JWT dicek ringan
// (tanpa tanda tangan); backend tetap memverifikasi token + status staff di setiap request.
export const STAFF_TOKEN_COOKIE = "wavy_staff_token";

/** true bila token staff penuh (bukan token sinkron staff nonaktif) dan belum kedaluwarsa. */
export function staffTokenValid(token: string | null | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const part = token.split(".")[1];
  if (!part) return false;
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    const p = JSON.parse(json) as { typ?: unknown; scope?: unknown; exp?: unknown };
    if (typeof p.exp === "number" && p.exp * 1000 <= now) return false;
    return p.typ === "staff" && p.scope === "full";
  } catch {
    return false;
  }
}
