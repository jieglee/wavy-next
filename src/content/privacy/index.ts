import { privacyEn } from "./en";
import { privacyId } from "./id";
import type { PrivacySection } from "./types";

export type { PrivacyBlock, PrivacyItem, PrivacySection } from "./types";
export { splitBold } from "./types";

// Sama seperti S&K: teks legal panjang sengaja di luar messages next-intl (messages dikirim ke klien di setiap
// halaman), dokumen ini hanya dirender di server untuk /privacy. Locale tetap dari next-intl.
export function getPrivacySections(locale: string): PrivacySection[] {
  return locale === "en" ? privacyEn : privacyId;
}
