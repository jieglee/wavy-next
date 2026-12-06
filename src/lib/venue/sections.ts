import type { VenueCategory, VenueResponse } from "./api";
import { categoryToken, type VenueToken } from "./colors";

// Status tiap section untuk peta venue, dihitung dari data kuota & periode jual yang sama dengan halaman konser.
//   available : dijual, sisa cukup
//   low       : dijual, sisa <= 20% kuota (hampir habis)
//   soldout   : sisa 0 (abu-abu)
//   offsale   : kategori belum dibuka / periode sudah lewat (redup)
//   unmapped  : section belum dipetakan atau kategorinya nonaktif (redup, tidak bisa dipilih)
export type SectionStatus =
  "available" | "low" | "soldout" | "offsale" | "unmapped";

export type SectionInfo = {
  key: string;
  status: SectionStatus;
  category: VenueCategory | null;
  /** token warna kategori (null = belum dipetakan) */
  token: VenueToken | null;
};

export const LOW_RATIO = 0.2;

export function categoryStatus(
  c: VenueCategory,
): Exclude<SectionStatus, "unmapped"> {
  if (c.remaining <= 0 || c.sales_status === "sold_out") return "soldout";
  if (c.sales_status !== "open") return "offsale";
  return c.remaining <= Math.max(1, Math.floor(c.quota * LOW_RATIO))
    ? "low"
    : "available";
}

/** Bisa dipilih untuk dibeli: hanya section yang kategorinya sedang dijual dan masih ada sisa. */
export const isBuyable = (s: SectionInfo | undefined) =>
  s?.status === "available" || s?.status === "low";

export function sectionInfoMap(
  venue: VenueResponse,
  keys: string[],
): Map<string, SectionInfo> {
  const byId = new Map(
    venue.categories.map((c, i) => [c.id, { c, token: categoryToken(i) }]),
  );
  const mapped = new Map(venue.sections.map((s) => [s.key, s.category_id]));
  return new Map(
    keys.map((key) => {
      const hit = byId.get(mapped.get(key) ?? -1);
      const info: SectionInfo = hit
        ? {
            key,
            status: categoryStatus(hit.c),
            category: hit.c,
            token: hit.token,
          }
        : { key, status: "unmapped", category: null, token: null };
      return [key, info];
    }),
  );
}

/** Kategori yang punya minimal satu section di peta, urut sesuai API, beserta key section-nya. */
export function mappedCategories(venue: VenueResponse) {
  return venue.categories
    .map((c, i) => ({
      category: c,
      token: categoryToken(i),
      sections: venue.sections
        .filter((s) => s.category_id === c.id)
        .map((s) => s.key)
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    }))
    .filter((x) => x.sections.length > 0);
}
