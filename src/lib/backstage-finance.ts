// Rekening & Informasi Legal Event Creator — tipe respons backend (/backstage/bank-account, /backstage/legal)
// dan aturan validasi yang sama dengan backend (wavy-backend src/modules/backstage/finance.schema.ts).

export const BANKS = [
  "BCA",
  "Mandiri",
  "BRI",
  "CIMB Niaga",
  "BNI",
  "CIMB Niaga Syariah",
  "Muamalat",
  "BTN",
  "Danamon",
  "Mega",
  "Sinarmas",
  "Commonwealth",
  "OCBC NISP",
  "Bukopin",
  "BCA Syariah",
  "Citibank",
  "BTPN",
  "DBS Indonesia",
  "Standard Chartered",
  "BII Maybank",
  "PT. Bank Syariah Indonesia Tbk",
  "PT. Bank National Nobu",
  "Permata",
  "PT. Bank Digital BCA",
  "Bank Victoria International",
  "PT. Allo Bank Indonesia",
] as const;

export type BankAccount = {
  bank_name: string;
  account_holder: string;
  /** backend tidak pernah mengirim nomor rekening utuh */
  account_number_last4: string;
  branch: string;
  city: string;
  updated_at: string;
};

export type LegalStatus = "unverified" | "pending" | "verified" | "needs_revision";
export type EntityType = "individual" | "company";
export type DocKind = "ktp" | "npwp" | "deed" | "nib";

export type LegalFields = {
  ktp_number: string | null;
  ktp_name: string | null;
  ktp_address: string | null;
  npwp_number: string | null;
  npwp_name: string | null;
  npwp_address: string | null;
  deed_number: string | null;
  deed_name: string | null;
  deed_address: string | null;
  nib_number: string | null;
};

export type LegalDocument = { kind: DocKind; file_name: string; mime_type: string; size_bytes: number; uploaded_at: string };

export type LegalInfo = {
  status: LegalStatus;
  entity_type: EntityType | null;
  fields: LegalFields | null;
  review_note: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  documents: LegalDocument[];
};

export const MAX_DOC_BYTES = 2 * 1024 * 1024;
export const DOC_ACCEPT = "application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png";
const DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** null = file valid; selain itu kunci pesan error (Backstage.legal.fileErrors.*) */
export function checkDocFile(file: File): "type" | "size" | null {
  const byExt = /\.(pdf|jpe?g|png)$/i.test(file.name);
  if (!DOC_TYPES.includes(file.type) && !byExt) return "type";
  if (file.size === 0 || file.size > MAX_DOC_BYTES) return "size";
  return null;
}

/** Spasi, titik, strip, dan garis miring diabaikan (sama dengan backend). */
export const digitsOnly = (v: string) => v.replace(/[\s.\-/]/g, "");
export const isAccountNumber = (v: string) => /^[0-9]{5,20}$/.test(digitsOnly(v));
export const isKtp = (v: string) => /^[0-9]{16}$/.test(digitsOnly(v));
export const isNpwp = (v: string) => /^[0-9]{15,16}$/.test(digitsOnly(v));
export const isNib = (v: string) => /^[0-9]{13}$/.test(digitsOnly(v));

/** Samarkan nomor identitas untuk tampilan: hanya 4 digit terakhir. */
export const maskTail = (v: string | null | undefined) => (v ? `•••• ${v.slice(-4)}` : "—");

export const formatBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
