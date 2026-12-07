"use client";

import { useSyncExternalStore } from "react";

// Preferensi tampilan dasbor akun yang disalin ke perangkat (localStorage, selalu dibungkus try/catch:
// Safari private mode / storage penuh tidak boleh membuat dasbor crash).
// Dibaca lewat useSyncExternalStore; snapshot server = nilai default supaya tidak ada hydration mismatch.

export type ThemePref = "light" | "dark" | "system";

const THEME_KEY = "wavy_theme";
// key lama dari shell sebelumnya dipertahankan supaya pilihan user tidak hilang
const SIDEBAR_KEY = "wavy_sidebar_collapsed";
const EVENT = "wavy-account-prefs";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* abaikan: pilihan berlaku sampai halaman dimuat ulang */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const readTheme = (): ThemePref => {
  const v = read(THEME_KEY);
  return v === "light" || v === "dark" ? v : "system";
};

export const writeThemePref = (v: ThemePref) => write(THEME_KEY, v);
export const writeSidebarCollapsed = (v: boolean) => write(SIDEBAR_KEY, v ? "1" : "0");

// Salinan di perangkat; nilai di akun (GET/PATCH /me/preferences, lib/preferences) disalin ke sini oleh shell.
export function useThemePref(): [ThemePref, (v: ThemePref) => void] {
  const value = useSyncExternalStore(subscribe, readTheme, () => "system" as const);
  return [value, writeThemePref];
}

/** Sidebar desktop ciut (rail). Default: lebar. */
export function useSidebarCollapsed(): [boolean, (v: boolean) => void] {
  const value = useSyncExternalStore(subscribe, () => read(SIDEBAR_KEY) === "1", () => false);
  return [value, writeSidebarCollapsed];
}

const DARK_QUERY = "(prefers-color-scheme: dark)";
function subscribeScheme(cb: () => void) {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Tema efektif: pilihan user, atau tema sistem saat "system". */
export function useResolvedDark(): boolean {
  const [pref] = useThemePref();
  const systemDark = useSyncExternalStore(subscribeScheme, () => window.matchMedia(DARK_QUERY).matches, () => false);
  return pref === "dark" || (pref === "system" && systemDark);
}
