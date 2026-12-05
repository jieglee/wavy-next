import { ApiError, apiGet } from "@/lib/api";

export type VerifyResult =
  | { kind: "ok"; id: number; title: string; organizer: string; url: string }
  | { kind: "not_event"; host: string }
  | { kind: "not_verified"; host: string }
  | { kind: "not_found"; host: string }
  | { kind: "error"; offline: boolean };

/** Tautan yang diketik pengguna → URL; skema boleh dihilangkan. null bila bukan format URL website. */
export function parseWebsiteUrl(input: string): URL | null {
  const v = input.trim();
  if (!v || /\s/.test(v)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  // hostname wajib berupa domain (ada titik, label valid) atau localhost untuk pengembangan
  const host = url.hostname.toLowerCase();
  const isDomain = /^(?=.{1,253}$)([a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z]{2,63}$/.test(host);
  if (!isDomain && host !== "localhost") return null;
  return url;
}

/**
 * Verifikasi tautan halaman penjualan tiket.
 * Domain resmi = domain tempat Wavy sendiri berjalan. Untuk tautan halaman event (…/concerts/:id),
 * keberadaan event dicek ke backend lewat GET /concerts/:id — backend hanya mengembalikan event
 * yang dipublikasikan EO aktif, jadi "ditemukan" berarti halaman resmi.
 */
export async function verifyEventUrl(url: URL, officialHost: string): Promise<VerifyResult> {
  const host = url.host.toLowerCase();
  if (host !== officialHost.toLowerCase()) return { kind: "not_verified", host };

  const m = url.pathname.match(/\/concerts\/(\d+)(?:\/|$)/);
  if (!m) return { kind: "not_event", host };

  try {
    const ev = await apiGet<{ id: number; title: string; organizer?: { name: string } }>(`/concerts/${m[1]}`);
    return { kind: "ok", id: ev.id, title: ev.title, organizer: ev.organizer?.name ?? "", url: url.href };
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return { kind: "not_found", host };
    return { kind: "error", offline: err instanceof ApiError && err.status === 0 };
  }
}
