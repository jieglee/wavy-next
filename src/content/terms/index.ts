import { parseTerms, type TermsPart } from "./parse";
import { termsEn } from "./en";
import { termsId } from "./id";

export type { TermsBlock, TermsListItem, TermsPart, TermsSection } from "./parse";

// Teks legal panjang sengaja di luar messages next-intl: messages dikirim ke klien di setiap halaman,
// sedangkan dokumen ini hanya dirender di server untuk /terms. Locale tetap dari next-intl.
const parsed: Record<"id" | "en", TermsPart[]> = { id: parseTerms(termsId), en: parseTerms(termsEn) };

export function getTermsParts(locale: string): TermsPart[] {
  return locale === "en" ? parsed.en : parsed.id;
}
