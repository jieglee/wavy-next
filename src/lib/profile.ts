import { apiPatch } from "@/lib/api";

// GET/PATCH /me (wavy-backend feat/customer-profile-otp, feat/customer-profile-fields)
export interface CustomerProfile {
  id: number;
  email: string;
  name: string | null;
  phone: string;
  first_name: string | null;
  last_name: string | null;
  /** YYYY-MM-DD */
  birth_date: string | null;
  /** L = laki-laki, P = perempuan */
  gender: "L" | "P" | null;
  avatar_url: string | null;
  /** NIK tersamar (3201********0001) atau ""; NIK utuh hanya di GET /me/checkout-profile */
  id_number_masked?: string;
  needs_name: boolean;
}

/** Form Informasi Personal (halaman /me). Batas sama dengan profileSchema backend. */
export interface PersonalInfo {
  first_name: string;
  last_name: string;
  phone: string;
  birth_date: string;
  gender: "L" | "P";
  avatar_url: string | null;
}
export const FIRST_NAME_MAX = 40;
export const LAST_NAME_MAX = 39;

export const updatePersonalInfo = (data: PersonalInfo) => apiPatch<CustomerProfile>("/me", data);

// Kode negara nomor ponsel; nomor disimpan sebagai "+62 81234567890".
export const PHONE_COUNTRIES = [
  { code: "62", iso: "ID" },
  { code: "60", iso: "MY" },
  { code: "65", iso: "SG" },
  { code: "66", iso: "TH" },
  { code: "63", iso: "PH" },
  { code: "84", iso: "VN" },
  { code: "61", iso: "AU" },
  { code: "81", iso: "JP" },
  { code: "82", iso: "KR" },
  { code: "1", iso: "US" },
  { code: "44", iso: "GB" },
] as const;

/** "+62 812-3456" / "0812..." / "" -> { country: "62", national: "8123456" } (hanya digit, tanpa 0 di depan). */
export function splitPhone(phone: string): { country: string; national: string } {
  const raw = phone.trim();
  const plus = raw.match(/^\+(\d+)[\s-]*(.*)$/);
  if (plus) {
    const rest = plus[1] + plus[2].replace(/\D/g, "");
    // kode terpanjang dulu (mis. "62" sebelum "6")
    const hit = [...PHONE_COUNTRIES].sort((a, b) => b.code.length - a.code.length).find((c) => rest.startsWith(c.code));
    if (hit) return { country: hit.code, national: rest.slice(hit.code.length).replace(/^0+/, "") };
  }
  return { country: "62", national: raw.replace(/\D/g, "").replace(/^0+/, "") };
}

export const joinPhone = (country: string, national: string) => `+${country} ${national.replace(/\D/g, "").replace(/^0+/, "")}`;

/** Nomor nasional 6–14 digit (tanpa kode negara & tanpa 0 di depan). */
export const phoneNationalValid = (national: string) => /^[1-9]\d{5,13}$/.test(national.replace(/\D/g, "").replace(/^0+/, ""));

// sama dengan profileSchema backend: nama 2–80 karakter setelah trim
export const NAME_MIN = 2;
export const NAME_MAX = 80;

export function nameError(name: string): "nameTooShort" | "nameTooLong" | null {
  const n = name.trim();
  if (n.length < NAME_MIN) return "nameTooShort";
  if (n.length > NAME_MAX) return "nameTooLong";
  return null;
}

export const updateProfile = (data: { name: string; phone?: string }) => apiPatch<CustomerProfile>("/me", data);
