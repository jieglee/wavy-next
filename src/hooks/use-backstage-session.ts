"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { clearBackstageSession, getBackstageAccount, getBackstageToken } from "@/lib/backstage-session";
import { backstageTokenRole, type BackstageRole } from "@/lib/backstage-token";

// cookie tidak punya event perubahan; snapshot dibaca ulang tiap render (string, jadi stabil)
const subscribe = () => () => {};
const serverSnapshot = () => null;

// Diset saat useBackstageUnauthorized sedang mengalihkan dengan alasan (?reason=...), supaya redirect biasa
// "cookie hilang" di useBackstageSession tidak menimpanya (keduanya terpicu oleh clearBackstageSession).
let redirectingWithReason = false;

/** Halaman masuk sesuai role: EO -> /creator/login, admin -> /admin/login. */
export const loginPathFor = (role: BackstageRole | null) => (role === "admin" ? "/admin/login" : "/creator/login");

/**
 * Sesi Backstage (EO & admin): cookie dari POST /backstage/login. Proxy sudah menolak /backstage/* tanpa cookie;
 * hook ini menjaga kasus cookie habis saat halaman terbuka. Profil terkini dari GET /backstage/me di shell.
 */
export function useBackstageSession() {
  const router = useRouter();
  const token = useSyncExternalStore(subscribe, getBackstageToken, serverSnapshot);
  const role = backstageTokenRole(token);

  useEffect(() => {
    // snapshot null saat render server/hidrasi, jadi cek cookie langsung
    if (getBackstageToken()) redirectingWithReason = false;
    else if (!redirectingWithReason) router.replace(loginPathFor(getBackstageAccount()?.role ?? null));
  }, [router, token]);

  function logout() {
    const target = loginPathFor(role);
    clearBackstageSession();
    router.replace(target);
  }

  const account = token ? getBackstageAccount() : null;
  return {
    role,
    isAdmin: role === "admin",
    name: account?.name ?? "",
    email: account?.email ?? "",
    /** true bila token sudah terbaca di client — dipakai sebagai syarat fetch */
    ready: !!token,
    logout,
  };
}

/**
 * 401 (token kedaluwarsa) atau 403 status EO (ditangguhkan saat sesi aktif) -> hapus sesi, ke halaman masuk.
 * Suspend langsung berlaku: backend menolak token lama dengan ORGANIZER_SUSPENDED.
 */
export function useBackstageUnauthorized(...errors: unknown[]) {
  const router = useRouter();
  const hit = errors.find(
    (e) =>
      e instanceof ApiError &&
      (e.status === 401 || (e.status === 403 && /^ORGANIZER_(SUSPENDED|PENDING|REJECTED)$/.test(e.code ?? "")))
  ) as ApiError | undefined;
  const reason = hit ? (hit.status === 401 ? "expired" : hit.code === "ORGANIZER_SUSPENDED" ? "suspended" : "inactive") : null;
  useEffect(() => {
    if (!reason) return;
    const target = loginPathFor(getBackstageAccount()?.role ?? null);
    redirectingWithReason = true;
    clearBackstageSession();
    router.replace(`${target}?reason=${reason}`);
  }, [reason, router]);
}
