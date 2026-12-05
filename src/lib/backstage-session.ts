// Sesi Backstage (EO & admin) terpisah dari sesi pelanggan (localStorage "wavy_auth_*").
// Token di cookie supaya proxy bisa menolak /backstage/* sebelum halaman dirender.
import { API_BASE, ApiError, api, parseApiError } from "@/lib/api";
import { BACKSTAGE_TOKEN_COOKIE, backstageTokenRole, type BackstageRole } from "@/lib/backstage-token";

const ACCOUNT_KEY = "wavy_backstage_account";
const MAX_AGE = 60 * 60 * 24; // = masa berlaku token backstage dari backend (24 jam)

export type BackstageAccount = {
  role: BackstageRole;
  id: number;
  name: string;
  email: string;
  organizer?: { id: number; status: string; whatsapp: string; event_types: string; social_link: string };
};

export function getBackstageToken(): string | null {
  if (typeof document === "undefined") return null;
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${BACKSTAGE_TOKEN_COOKIE}=`));
  const token = hit ? decodeURIComponent(hit.slice(BACKSTAGE_TOKEN_COOKIE.length + 1)) : null;
  return backstageTokenRole(token) ? token : null;
}

export function getBackstageRole(): BackstageRole | null {
  return backstageTokenRole(getBackstageToken());
}

export function setBackstageSession(token: string, account: BackstageAccount) {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${BACKSTAGE_TOKEN_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${MAX_AGE}; SameSite=Strict${secure}`;
  setBackstageAccount(account);
}

/** Simpan profil untuk tampilan awal (GET /backstage/me tetap sumber utama). */
export function setBackstageAccount(account: BackstageAccount) {
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  } catch {
    /* abaikan */
  }
}

export function clearBackstageSession() {
  if (typeof document === "undefined") return;
  document.cookie = `${BACKSTAGE_TOKEN_COOKIE}=; Path=/; Max-Age=0; SameSite=Strict`;
  try {
    localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* abaikan */
  }
}

export function getBackstageAccount(): BackstageAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as BackstageAccount) : null;
  } catch {
    return null;
  }
}

// Request backstage selalu memakai token backstage — tidak pernah jatuh ke token pelanggan.
function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getBackstageToken();
  if (!token) return Promise.reject(new ApiError(401, "backstage session missing"));
  return api<T>(path, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
}

const withBody = (method: string, data?: unknown): RequestInit => ({
  method,
  body: data === undefined ? undefined : JSON.stringify(data),
});

export const bsGet = <T>(path: string) => request<T>(path);
export const bsPost = <T>(path: string, data?: unknown) => request<T>(path, withBody("POST", data));
export const bsPut = <T>(path: string, data?: unknown) => request<T>(path, withBody("PUT", data));
export const bsPatch = <T>(path: string, data?: unknown) => request<T>(path, withBody("PATCH", data));
export const bsDelete = <T>(path: string) => request<T>(path, { method: "DELETE" });

/** Unduh file (mis. export CSV/XLSX, dokumen legal) dengan token backstage; nama file dari argumen atau Content-Disposition. */
export async function bsDownload(path: string, fileName?: string): Promise<void> {
  const token = getBackstageToken();
  if (!token) throw new ApiError(401, "backstage session missing");
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:1420/api/v1";
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch (cause) {
    throw new ApiError(0, cause instanceof Error ? cause.message : "Network error", "NETWORK_ERROR");
  }
  if (!res.ok) {
    const { parseApiError } = await import("@/lib/api");
    throw parseApiError(res.status, await res.json().catch(() => ({})));
  }
  const name = fileName ?? /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "wavy-export";
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Kirim multipart/form-data (unggah dokumen). Content-Type diisi browser beserta boundary-nya. */
export async function bsUpload<T>(path: string, form: FormData, method = "POST"): Promise<T> {
  const token = getBackstageToken();
  if (!token) throw new ApiError(401, "backstage session missing");
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, body: form, headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch (cause) {
    throw new ApiError(0, cause instanceof Error ? cause.message : "Network error", "NETWORK_ERROR");
  }
  const body: unknown = await res.json().catch(() => ({}));
  if (!res.ok) throw parseApiError(res.status, body);
  return body as T;
}

