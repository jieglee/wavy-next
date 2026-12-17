/**
 * Struktur dokumen Kebijakan Privasi (sama di web & mobile). Teks boleh memuat **tebal** (dua bintang).
 *   p        → paragraf
 *   ol       → daftar bernomor; tiap butir boleh punya judul tebal, paragraf, dan sub-butir berpoin
 *   ul       → daftar berpoin
 *   contact  → blok alamat kontak (baris pertama tebal)
 * Urutan & id bagian wajib sama di id.ts dan en.ts (dipakai untuk daftar isi & anchor).
 */
export type PrivacyItem = { title?: string; text?: string; bullets?: string[] };
export type PrivacyBlock =
  | { type: "p"; text: string }
  | { type: "ol"; items: PrivacyItem[] }
  | { type: "ul"; items: string[] }
  | { type: "contact"; lines: string[] };
export type PrivacySection = { id: string; title: string; blocks: PrivacyBlock[] };

/** Pecah teks menjadi potongan biasa / tebal berdasarkan penanda **...**. */
export function splitBold(text: string): { text: string; bold: boolean }[] {
  return text
    .split(/(\*\*[^*]+\*\*)/)
    .filter(Boolean)
    .map((s) => (s.startsWith("**") && s.endsWith("**") ? { text: s.slice(2, -2), bold: true } : { text: s, bold: false }));
}
