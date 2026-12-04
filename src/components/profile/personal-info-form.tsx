"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Camera, ChevronDown, CircleCheck, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { ApiError, setAuthUser } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import {
  FIRST_NAME_MAX,
  LAST_NAME_MAX,
  PHONE_COUNTRIES,
  joinPhone,
  phoneNationalValid,
  splitPhone,
  updatePersonalInfo,
  type CustomerProfile,
} from "@/lib/profile";
import { ACCEPT_IMAGES, UploadError, uploadAvatar } from "@/lib/upload";
import { cn } from "@/lib/utils";

type Field = "first_name" | "last_name" | "phone" | "birth_date" | "gender";
type Errors = Partial<Record<Field | "avatar", string>>;

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Input bergaya garis bawah (adaptasi LOKET) dengan token warna project.
const lineInput = (invalid?: boolean) =>
  cn(
    "w-full min-w-0 border-0 border-b bg-transparent px-0 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 sm:text-base",
    "focus:border-primary disabled:cursor-not-allowed disabled:text-muted-foreground",
    invalid ? "border-destructive" : "border-input"
  );

/**
 * Informasi Personal (halaman /me): foto profil, email (dari akun), nomor ponsel + kode negara, nama depan/belakang,
 * tanggal lahir, jenis kelamin. Simpan = PATCH /me; foto diunggah dulu ke Cloudinary (POST /me/avatar/sign),
 * URL-nya ikut tersimpan saat tombol Simpan ditekan.
 */
export function PersonalInfoForm({ profile, onSaved }: { profile: CustomerProfile; onSaved: (p: CustomerProfile) => void }) {
  const t = useTranslations("Profile.personal");
  const errorMessage = useErrorMessage();
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);

  const initialPhone = splitPhone(profile.phone ?? "");
  // nama depan/belakang dari kolom baru; kalau belum terisi, pecah nama lengkap (kata pertama = depan), sama dengan backend
  const [fallbackFirst, ...fallbackRest] = (profile.name ?? "").trim().split(/\s+/);
  const [firstName, setFirstName] = useState(profile.first_name ?? fallbackFirst ?? "");
  const [lastName, setLastName] = useState(profile.first_name !== null ? (profile.last_name ?? "") : fallbackRest.join(" "));
  const [country, setCountry] = useState(initialPhone.country);
  const [national, setNational] = useState(initialPhone.national);
  const [birthDate, setBirthDate] = useState(profile.birth_date ?? "");
  const [gender, setGender] = useState<"L" | "P" | "">(profile.gender ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  // tanda "Berhasil disimpan" di samping tombol, hilang sendiri setelah beberapa detik
  const [justSaved, setJustSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(savedTimer.current), []);
  const [errors, setErrors] = useState<Errors>({});

  const fid = (f: string) => `${id}-${f}`;
  const today = todayIso();
  const initial = (firstName || profile.email || "W").charAt(0).toUpperCase();

  function validate(): Errors {
    const e: Errors = {};
    if (!firstName.trim()) e.first_name = t("errors.firstNameRequired");
    else if (firstName.trim().length > FIRST_NAME_MAX) e.first_name = t("errors.tooLong", { max: FIRST_NAME_MAX });
    if (lastName.trim().length > LAST_NAME_MAX) e.last_name = t("errors.tooLong", { max: LAST_NAME_MAX });
    if (!national.trim()) e.phone = t("errors.phoneRequired");
    else if (!phoneNationalValid(national)) e.phone = t("errors.phoneInvalid");
    if (!birthDate) e.birth_date = t("errors.birthDateRequired");
    else if (birthDate > today || birthDate < "1900-01-01") e.birth_date = t("errors.birthDateRange");
    if (!gender) e.gender = t("errors.genderRequired");
    return e;
  }

  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setErrors((e) => ({ ...e, avatar: undefined }));
    try {
      const { url } = await uploadAvatar(file);
      setAvatarUrl(url);
    } catch (err) {
      const msg =
        err instanceof UploadError
          ? err.reason === "too_large"
            ? t("errors.avatarTooLarge")
            : err.reason === "type"
              ? t("errors.avatarType")
              : t("errors.avatarFailed")
          : errorMessage(err);
      setErrors((e) => ({ ...e, avatar: msg }));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(fid(Object.keys(found)[0]))?.focus();
      toast.error(t("errors.fixFields"));
      return;
    }
    setSaving(true);
    setJustSaved(false);
    try {
      const saved = await updatePersonalInfo({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: joinPhone(country, national),
        birth_date: birthDate,
        gender: gender as "L" | "P",
        avatar_url: avatarUrl,
      });
      setAuthUser({ name: saved.name, email: saved.email, avatar_url: saved.avatar_url });
      onSaved(saved);
      toast.success(t("saved"));
      setJustSaved(true);
      clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => setJustSaved(false), 5000);
    } catch (err) {
      // 400 VALIDATION_ERROR dari backend membawa nama field -> tampilkan di field itu
      const field = err instanceof ApiError ? (err.details.field as string | undefined) : undefined;
      if (field && ["first_name", "last_name", "phone", "birth_date", "gender"].includes(field)) {
        setErrors({ [field]: t("errors.server", { detail: err instanceof Error ? err.message : "" }) });
      }
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || uploading;

  return (
    <form onSubmit={submit} noValidate className="rounded-xl border border-border bg-background">
      <h2 className="border-b border-border px-4 py-4 font-display text-lg font-bold tracking-tight text-foreground sm:px-8 sm:py-5 sm:text-xl">
        {t("title")}
      </h2>

      <div className="space-y-6 px-4 py-6 sm:space-y-7 sm:px-8 sm:py-8">
        {/* Gambar profil: lingkaran, klik untuk ganti */}
        <div>
          <span className="mb-3 block text-sm font-medium text-foreground">{t("avatar")}</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              aria-label={t("changeAvatar")}
              className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-24 sm:w-24"
            >
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary dinamis milik pengguna
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-primary font-display text-3xl font-bold text-primary-foreground">
                  {initial}
                </span>
              )}
              <span
                className={cn(
                  "absolute inset-0 flex items-center justify-center bg-foreground/50 text-background transition-opacity",
                  uploading ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                )}
                aria-hidden
              >
                {uploading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
              </span>
            </button>
            <div className="min-w-0 space-y-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="text-sm font-semibold text-primary hover:underline disabled:opacity-60"
              >
                {uploading ? t("uploading") : t("changeAvatar")}
              </button>
              <p className="text-xs text-muted-foreground">{t("avatarHint")}</p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT_IMAGES}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => pickAvatar(e.target.files?.[0])}
            />
          </div>
          {errors.avatar && <FieldError>{errors.avatar}</FieldError>}
        </div>

        <FieldRow label={t("email")} htmlFor={fid("email")}>
          <input id={fid("email")} type="email" value={profile.email} disabled readOnly className={lineInput()} />
          <p className="mt-1 text-xs text-muted-foreground">{t("emailHint")}</p>
        </FieldRow>

        <FieldRow label={t("phone")} htmlFor={fid("phone")} required error={errors.phone}>
          <div className="flex items-end gap-3">
            <div className="relative shrink-0">
              <label htmlFor={fid("country")} className="sr-only">
                {t("countryCode")}
              </label>
              <select
                id={fid("country")}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className={cn(lineInput(), "appearance-none pr-6 font-mono")}
              >
                {PHONE_COUNTRIES.map((c) => (
                  <option key={c.iso} value={c.code}>
                    {c.iso} +{c.code}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            </div>
            <input
              id={fid("phone")}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              value={national}
              onChange={(e) => setNational(e.target.value.replace(/[^\d\s-]/g, ""))}
              placeholder="81234567890"
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? fid("phone-error") : undefined}
              className={cn(lineInput(!!errors.phone), "font-mono")}
            />
          </div>
        </FieldRow>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
          <FieldRow label={t("firstName")} htmlFor={fid("first_name")} required error={errors.first_name}>
            <input
              id={fid("first_name")}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              maxLength={FIRST_NAME_MAX}
              autoComplete="given-name"
              aria-invalid={!!errors.first_name}
              aria-describedby={errors.first_name ? fid("first_name-error") : undefined}
              className={lineInput(!!errors.first_name)}
            />
          </FieldRow>
          <FieldRow label={t("lastName")} htmlFor={fid("last_name")} error={errors.last_name}>
            <input
              id={fid("last_name")}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              maxLength={LAST_NAME_MAX}
              autoComplete="family-name"
              aria-invalid={!!errors.last_name}
              aria-describedby={errors.last_name ? fid("last_name-error") : undefined}
              className={lineInput(!!errors.last_name)}
            />
          </FieldRow>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
          <FieldRow label={t("birthDate")} htmlFor={fid("birth_date")} required error={errors.birth_date}>
            <input
              id={fid("birth_date")}
              type="date"
              value={birthDate}
              min="1900-01-01"
              max={today}
              onChange={(e) => setBirthDate(e.target.value)}
              autoComplete="bday"
              aria-invalid={!!errors.birth_date}
              aria-describedby={errors.birth_date ? fid("birth_date-error") : undefined}
              className={cn(lineInput(!!errors.birth_date), "font-mono")}
            />
          </FieldRow>

          <fieldset aria-describedby={errors.gender ? fid("gender-error") : undefined}>
            <legend className="mb-2 text-sm font-medium text-foreground">
              {t("gender")}
              <span className="ml-0.5 text-destructive" aria-hidden>
                *
              </span>
            </legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2 py-2">
              {(["L", "P"] as const).map((g) => (
                <label key={g} className="flex cursor-pointer items-center gap-2 text-sm text-foreground sm:text-base">
                  <input
                    id={g === "L" ? fid("gender") : undefined}
                    type="radio"
                    name={fid("gender")}
                    value={g}
                    checked={gender === g}
                    onChange={() => setGender(g)}
                    className="h-4 w-4 accent-primary"
                  />
                  {t(g === "L" ? "male" : "female")}
                </label>
              ))}
            </div>
            {errors.gender && <FieldError id={fid("gender-error")}>{errors.gender}</FieldError>}
          </fieldset>
        </div>
      </div>

      <div className="flex flex-col items-stretch gap-3 border-t border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-end sm:px-8">
        <p role="status" aria-live="polite" className="flex min-h-5 items-center justify-center gap-1.5 text-sm font-semibold text-success sm:justify-end">
          {justSaved && (
            <>
              <CircleCheck className="h-4 w-4 shrink-0" aria-hidden />
              {t("savedInline")}
            </>
          )}
        </p>
        <button
          type="submit"
          disabled={busy}
          className={cn(
            "inline-flex items-center justify-center gap-2 rounded-lg px-8 py-2.5 text-sm font-bold text-primary-foreground transition hover:brightness-110 disabled:opacity-60",
            justSaved ? "bg-success" : "bg-primary"
          )}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : justSaved && <CircleCheck className="h-4 w-4" />}
          {saving ? t("saving") : justSaved ? t("savedButton") : t("save")}
        </button>
      </div>
    </form>
  );

}

function FieldRow({
  label,
  htmlFor,
  required,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {error && <FieldError id={`${htmlFor}-error`}>{error}</FieldError>}
    </div>
  );
}

function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-destructive">
      {children}
    </p>
  );
}
