// Zod 4 (versi yang sama dengan tooling: eslint-plugin-react-hooks, shadcn) — satu versi di pohon dependensi.
import { z } from "zod";

// Validasi data pemesan & pemegang tiket di checkout. Aturan SAMA dengan backend
// (wavy-backend/src/utils/buyer-data.ts + customer.schema.ts) dan app mobile (wavy-mobile/src/lib/validation.ts);
// ubah ketiganya bersamaan. Pesan = kunci next-intl di namespace "Checkout.errors".

/** 08xx / 628xx / +628xx (spasi, titik, strip, kurung diabaikan) -> 628xxxxxxxxx */
export function normalizeWaNumber(raw: string): string {
  const s = raw.replace(/[\s().-]/g, "");
  if (s.startsWith("+62")) return `62${s.slice(3)}`;
  if (s.startsWith("0")) return `62${s.slice(1)}`;
  return s;
}

export const WA_NUMBER = /^628\d{8,11}$/;
export const NIK = /^\d{16}$/;

/** 3201234567890001 -> 3201********0001 (tampilan konfirmasi; API juga hanya mengirim NIK ter-mask) */
export function maskNik(nik: string): string {
  if (!nik) return "";
  if (nik.length <= 8) return "*".repeat(nik.length);
  return `${nik.slice(0, 4)}${"*".repeat(nik.length - 8)}${nik.slice(-4)}`;
}

const fullName = z.string().trim().min(1, "fullName").max(100, "fullNameLong");
const nik = z
  .string()
  .transform((s) => s.replace(/\s/g, ""))
  .pipe(z.string().min(1, "idNumber").regex(NIK, "idNumberFormat"));

/** tanggal lahir valid, tidak di masa depan, tahun 4 digit sejak 1900 */
function dobIssue(day: string, month: string, year: string): string | null {
  if (!day || !month || !year) return "dobRequired";
  const d = Number(day), m = Number(month), y = Number(year);
  if (year.length !== 4 || y < 1900 || y > new Date().getFullYear()) return "dobYear";
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d || date > new Date()) return "dobInvalid";
  return null;
}

const dob = z
  .object({ day: z.string(), month: z.string(), year: z.string() })
  .superRefine((v, ctx) => {
    const issue = dobIssue(v.day, v.month, v.year);
    if (issue) ctx.addIssue({ code: "custom", message: issue });
  })
  .transform((v) => `${v.year}-${v.month.padStart(2, "0")}-${v.day.padStart(2, "0")}`);

export const holderSchema = z.object({ fullName, idNumber: nik });

export const checkoutSchema = z.object({
  fullName,
  email: z.string().trim().min(1, "emailRequired").email("emailInvalid").max(200, "emailInvalid"),
  phone: z
    .string()
    .transform(normalizeWaNumber)
    .pipe(z.string().min(1, "phoneRequired").regex(WA_NUMBER, "phoneFormat")),
  idNumber: nik,
  dob,
  gender: z.enum(["L", "P"], { error: "gender" }),
  waConsent: z.enum(["Ya", "Tidak"], { error: "completeForm" }),
  holders: z.array(holderSchema).min(1, "completeForm").max(4, "completeForm"),
  agreeTerms: z.literal(true, { error: "agreeTerms" }),
  agreeData: z.literal(true, { error: "agreeData" }),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

/** Satu kunci pesan per field (path digabung titik, mis. "holders.1.idNumber"). */
export function checkoutErrors(values: CheckoutInput): { data: CheckoutData; errors: null } | { data: null; errors: Record<string, string> } {
  const result = checkoutSchema.safeParse(values);
  if (result.success) return { data: result.data, errors: null };
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path.join(".") || "form";
    errors[field] ??= issue.message;
  }
  return { data: null, errors };
}

/** Field backend (createOrderSchema) -> field form, untuk VALIDATION_ERROR { field } dari server. */
export function formFieldFromApi(field: string): string {
  const map: Record<string, string> = {
    full_name: "fullName",
    id_number: "idNumber",
    birth_date: "dob",
    wa_consent: "waConsent",
    agree_terms: "agreeTerms",
    agree_data: "agreeData",
  };
  const m = /^holders\.(\d+)\.(full_name|id_number)$/.exec(field);
  if (m) return `holders.${m[1]}.${m[2] === "full_name" ? "fullName" : "idNumber"}`;
  return map[field] ?? field;
}

/** pesan error server per field -> kunci "Checkout.errors.*" */
export function messageKeyForApiField(field: string): string {
  const f = formFieldFromApi(field);
  if (f.endsWith("idNumber")) return "idNumberFormat";
  if (f.endsWith("fullName")) return "fullName";
  if (f === "phone") return "phoneFormat";
  if (f === "email") return "emailInvalid";
  if (f === "dob") return "dobInvalid";
  if (f === "gender" || f === "agreeTerms" || f === "agreeData") return f;
  return "completeForm";
}
