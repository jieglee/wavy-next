// Sesi mode staff (petugas gate) di web. Token di cookie supaya proxy bisa mengarahkan /staff/* ke /staff/login
// sebelum halaman dirender; profil di localStorage untuk tampilan awal (GET /staff/me tetap sumber utama).
import { ApiError, api } from "@/lib/api";
import { STAFF_TOKEN_COOKIE, staffTokenValid } from "@/lib/staff-token";

const ACCOUNT_KEY = "wavy_staff_account";
const MAX_AGE = 60 * 60 * 12; // = masa berlaku token staff dari backend (12 jam)

export type StaffAccount = {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  organizer: { id: number; name: string };
};

export type StaffEvent = {
  id: number;
  title: string;
  date: string;
  venue: string;
  poster_url: string;
  banner_url: string;
  organizer_name: string;
  ends_at: string;
  tickets: number;
  checked_in: number;
};

export type StaffStats = { tickets: number; checked_in: number; mine: number };

export type StaffScan = {
  code: string;
  status: "valid" | "rejected";
  reason: string | null;
  at: string;
  event_id: number;
  event_title: string;
  category_name: string | null;
  owner_name: string | null;
  device: string;
};

export function getStaffToken(): string | null {
  if (typeof document === "undefined") return null;
  const hit = document.cookie.split("; ").find((c) => c.startsWith(`${STAFF_TOKEN_COOKIE}=`));
  const token = hit ? decodeURIComponent(hit.slice(STAFF_TOKEN_COOKIE.length + 1)) : null;
  return staffTokenValid(token) ? token : null;
}

export function setStaffSession(token: string, account: StaffAccount) {
  if (typeof document === "undefined") return;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${STAFF_TOKEN_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${MAX_AGE}; SameSite=Strict${secure}`;
  setStaffAccount(account);
}

export function setStaffAccount(account: StaffAccount) {
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  } catch {
    /* abaikan */
  }
}

export function getStaffAccount(): StaffAccount | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    return raw ? (JSON.parse(raw) as StaffAccount) : null;
  } catch {
    return null;
  }
}

export function clearStaffSession() {
  if (typeof document === "undefined") return;
  document.cookie = `${STAFF_TOKEN_COOKIE}=; Path=/; Max-Age=0; SameSite=Strict`;
  try {
    localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* abaikan */
  }
}

// Request staff selalu memakai token staff — tidak pernah jatuh ke token pelanggan / Backstage.
function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStaffToken();
  if (!token) return Promise.reject(new ApiError(401, "staff session missing"));
  return api<T>(path, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
}

const withBody = (method: string, data?: unknown): RequestInit => ({
  method,
  body: data === undefined ? undefined : JSON.stringify(data),
});

export const stGet = <T>(path: string) => request<T>(path);
export const stPost = <T>(path: string, data?: unknown) => request<T>(path, withBody("POST", data));
export const stPatch = <T>(path: string, data?: unknown) => request<T>(path, withBody("PATCH", data));
