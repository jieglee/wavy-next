// Dipakai proxy dan client: tanpa dependensi browser selain atob.
// Satu cookie sesi untuk Backstage (EO & admin). Isi JWT dicek ringan (tanpa tanda tangan);
// backend tetap memverifikasi token + status EO di setiap request.
export const BACKSTAGE_TOKEN_COOKIE = "wavy_backstage_token";

export type BackstageRole = "admin" | "organizer";

/** Role dari token backstage yang masih berlaku, atau null. Token admin lama { admin_id } = admin. */
export function backstageTokenRole(token: string | null | undefined, now = Date.now()): BackstageRole | null {
  if (!token) return null;
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    const p = JSON.parse(json) as { typ?: unknown; role?: unknown; admin_id?: unknown; exp?: unknown };
    if (typeof p.exp === "number" && p.exp * 1000 <= now) return null;
    if (typeof p.admin_id === "number") return "admin";
    if (p.typ === "backstage" && (p.role === "admin" || p.role === "organizer")) return p.role;
    return null;
  } catch {
    return null;
  }
}
