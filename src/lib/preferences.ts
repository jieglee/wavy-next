import { apiGet, apiPatch } from "@/lib/api";
import type { ThemePref } from "@/lib/account-prefs";

// GET/PATCH /me/preferences (wavy-backend migration 014): halaman Pengaturan.
// Sumber kebenaran = akun (ikut ke perangkat lain). Tema & sidebar juga disalin ke localStorage
// (lib/account-prefs) supaya halaman langsung tampil benar tanpa menunggu API.
export interface Preferences {
  notify_wa_orders: boolean;
  notify_wa_reminders: boolean;
  notify_email_orders: boolean;
  notify_email_reminders: boolean;
  theme: ThemePref;
  /** null = belum pernah memilih (bahasa mengikuti URL) */
  locale: "id" | "en" | null;
  sidebar: "panel" | "rail";
}

export type NotifyKey = "notify_wa_orders" | "notify_wa_reminders" | "notify_email_orders" | "notify_email_reminders";

export const getPreferences = () => apiGet<Preferences>("/me/preferences");
export const updatePreferences = (patch: Partial<Omit<Preferences, "locale">> & { locale?: "id" | "en" }) =>
  apiPatch<Preferences>("/me/preferences", patch);
