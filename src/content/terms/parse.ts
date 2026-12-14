/**
 * Format teks Syarat dan Ketentuan (satu baris = satu blok):
 *   # Judul bagian        → bagian (Kreator Event / Pembeli)
 *   ## Judul pasal        → pasal (A, B, C, ...)
 *   p: teks               → paragraf
 *   !: teks               → paragraf tebal (penekanan dari sumber)
 *   h: teks               → subjudul kecil
 *   1. teks               → butir daftar bernomor (nomor diatur ulang otomatis)
 *     a. teks             → subbutir berhuruf di bawah butir terakhir
 *     - teks              → paragraf menjorok tanpa nomor di bawah butir terakhir
 * Baris kosong diabaikan.
 */
export type TermsListItem = { text: string; sub?: string[]; paras?: string[] };
export type TermsBlock =
  | { type: "p"; text: string }
  | { type: "strong"; text: string }
  | { type: "h"; text: string }
  | { type: "ol"; items: TermsListItem[] };
export type TermsSection = { title: string; blocks: TermsBlock[] };
export type TermsPart = { title: string; intro: TermsBlock[]; sections: TermsSection[] };

export function parseTerms(source: string): TermsPart[] {
  const parts: TermsPart[] = [];
  let blocks: TermsBlock[] | null = null;

  const lastItem = (line: string) => {
    const list = blocks?.at(-1);
    if (list?.type !== "ol") throw new Error(`Subbutir tanpa butir induk: ${line}`);
    return list.items.at(-1)!;
  };

  for (const raw of source.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    let m: RegExpMatchArray | null;

    if ((m = line.match(/^# (.+)$/))) {
      const part: TermsPart = { title: m[1], intro: [], sections: [] };
      parts.push(part);
      blocks = part.intro;
    } else if ((m = line.match(/^## (.+)$/))) {
      const part = parts.at(-1);
      if (!part) throw new Error(`Pasal di luar bagian: ${line}`);
      const section: TermsSection = { title: m[1], blocks: [] };
      part.sections.push(section);
      blocks = section.blocks;
    } else if (!blocks) {
      throw new Error(`Teks sebelum bagian pertama: ${line}`);
    } else if ((m = line.match(/^\s+[a-z]\. (.+)$/))) {
      const item = lastItem(line);
      (item.sub ??= []).push(m[1]);
    } else if ((m = line.match(/^\s+- (.+)$/))) {
      const item = lastItem(line);
      (item.paras ??= []).push(m[1]);
    } else if ((m = line.match(/^\d+\. (.+)$/))) {
      const list = blocks.at(-1);
      if (list?.type === "ol") list.items.push({ text: m[1] });
      else blocks.push({ type: "ol", items: [{ text: m[1] }] });
    } else if ((m = line.match(/^(p|!|h): (.+)$/))) {
      const type = m[1] === "p" ? "p" : m[1] === "!" ? "strong" : "h";
      blocks.push({ type, text: m[2] });
    } else {
      throw new Error(`Baris tidak dikenali: ${line}`);
    }
  }
  return parts;
}
