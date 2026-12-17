"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { Camera, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { ApiError, apiPatch, setAuthUser } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { FIRST_NAME_MAX, LAST_NAME_MAX, type CustomerProfile } from "@/lib/profile";
import { NIK, WA_NUMBER, normalizeWaNumber } from "@/lib/checkout-schema";
import { ACCEPT_IMAGES, UploadError, checkAvatarFile, uploadAvatar } from "@/lib/upload";
import { avatarDraft, blobToDataUrl, type AvatarDraft } from "@/lib/avatar-draft";
import { BirthDatePicker } from "@/components/profile/birth-date-picker";
import { cn } from "@/lib/utils";
import { glassCard, staggerChild } from "./account-ui";
import { InsetGroup } from "./settings-ui";

// Profil gaya Apple ID (DESIGN.md §2.6): kartu identitas (foto, nama, email) + grup isian yang disimpan sendiri-sendiri
// lewat PATCH /me. Validasi = aturan checkout (lib/checkout-schema: WA 08xx/628xx, NIK 16 digit) dan batas backend.

export type AccountProfile = CustomerProfile;
type Patch = Partial<{
  first_name: string;
  last_name: string;
  phone: string;
  birth_date: string;
  gender: "L" | "P";
  avatar_url: string | null;
  id_number: string;
}>;

const savePatch = (p: Patch) => apiPatch<AccountProfile>("/me", p);

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const fieldClass = (invalid?: boolean) =>
  cn(
    "h-10 w-full min-w-0 rounded-[10px] border bg-background px-3 text-[14px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/70",
    "focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground",
    invalid ? "border-destructive" : "border-input"
  );

/**
 * Simpan satu grup: validasi lokal -> PATCH /me -> perbarui profil bersama + salinan sesi (nama/foto di sidebar).
 * Error field dari backend (400 VALIDATION_ERROR { field }) ditampilkan di field itu.
 */
function useGroupSave(onSaved: (p: AccountProfile) => void) {
  const t = useTranslations("Profile.personal");
  const errorMessage = useErrorMessage();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function run(found: Record<string, string>, patch: () => Patch) {
    setErrors(found);
    setSaved(false);
    if (Object.keys(found).length) return false;
    setSaving(true);
    try {
      const p = await savePatch(patch());
      setAuthUser({ name: p.name, email: p.email, avatar_url: p.avatar_url });
      onSaved(p);
      setSaved(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaved(false), 4000);
      return true;
    } catch (err) {
      const field = err instanceof ApiError ? (err.details.field as string | undefined) : undefined;
      if (field) setErrors({ [field]: t("errors.server", { detail: err instanceof Error ? err.message : "" }) });
      toast.error(errorMessage(err));
      return false;
    } finally {
      setSaving(false);
    }
  }
  return { saving, saved, errors, setErrors, run };
}

/** Kartu grup berisi form + tombol Simpan sendiri. */
function GroupForm({
  title,
  footer,
  onSubmit,
  saving,
  saved,
  dirty,
  children,
}: {
  title: string;
  footer?: ReactNode;
  onSubmit: () => void;
  saving: boolean;
  saved: boolean;
  dirty: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Account.profile");
  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <InsetGroup
        title={title}
        footer={footer}
        action={
          <p role="status" aria-live="polite" className="text-xs text-success">
            {saved ? t("saved") : ""}
          </p>
        }
      >
        <div className="space-y-4 px-4 py-4 sm:px-5">{children}</div>
        <div className="flex justify-end bg-foreground/[0.015] px-4 py-2.5 sm:px-5">
          <button
            type="submit"
            disabled={saving || !dirty}
            className="inline-flex h-8 items-center gap-1.5 rounded-[9px] bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </InsetGroup>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-[160px_1fr] sm:items-start sm:gap-4">
      <label htmlFor={htmlFor} className="pt-0 text-[13px] font-medium text-foreground sm:pt-2.5">
        {label}
        {required && (
          <span className="ml-0.5 text-destructive" aria-hidden>
            *
          </span>
        )}
      </label>
      <div className="min-w-0">
        {children}
        {hint && !error && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
        {error && (
          <p id={`${htmlFor}-error`} role="alert" className="mt-1.5 text-xs font-medium text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/* ---------- kartu identitas: foto besar, nama, email ---------- */

export function ProfileHero({ profile, onSaved }: { profile: AccountProfile; onSaved: (p: AccountProfile) => void }) {
  const t = useTranslations("Profile.personal");
  const ta = useTranslations("Account.profile");
  const errorMessage = useErrorMessage();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<AvatarDraft | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // draft foto bertahan setelah refresh (IndexedDB), sama seperti form lama
  useEffect(() => {
    let cancelled = false;
    avatarDraft
      .get(profile.id)
      .then(async (d) => {
        if (!d || cancelled) return;
        const url = await blobToDataUrl(d.blob);
        if (cancelled) return;
        setDraft(d);
        setPreview(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [profile.id]);

  const uploadError = (err: unknown) =>
    err instanceof UploadError
      ? err.reason === "too_large"
        ? t("errors.avatarTooLarge")
        : err.reason === "type"
          ? t("errors.avatarType")
          : t("errors.avatarFailed")
      : errorMessage(err);

  async function pick(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setError(null);
    try {
      checkAvatarFile(file);
    } catch (err) {
      setError(uploadError(err));
      return;
    }
    const next: AvatarDraft = { blob: file, name: file.name, type: file.type, updatedAt: Date.now() };
    setDraft(next);
    setPreview(await blobToDataUrl(file));
    await avatarDraft.put(profile.id, next).catch(() => {});
  }

  async function cancel() {
    setDraft(null);
    setPreview(null);
    setError(null);
    await avatarDraft.remove(profile.id).catch(() => {});
  }

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      let url = draft.uploadedUrl;
      if (!url) {
        url = (await uploadAvatar(new File([draft.blob], draft.name, { type: draft.type }))).url;
        const uploaded = { ...draft, uploadedUrl: url };
        setDraft(uploaded);
        await avatarDraft.put(profile.id, uploaded).catch(() => {});
      }
      const p = await savePatch({ avatar_url: url });
      setAuthUser({ name: p.name, email: p.email, avatar_url: p.avatar_url });
      onSaved(p);
      await cancel();
    } catch (err) {
      const msg = uploadError(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  const name = profile.name?.trim() || profile.email.split("@")[0];
  const src = preview ?? profile.avatar_url;

  return (
    <motion.section variants={staggerChild} className={cn(glassCard, "flex flex-col items-center px-5 py-7 text-center")}>
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        aria-label={t("changeAvatar")}
        className="group relative size-24 overflow-hidden rounded-full bg-muted ring-1 ring-glass-border outline-none focus-visible:ring-2 focus-visible:ring-primary sm:size-28"
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- pratinjau draft (data URL) / foto profil pengguna (Cloudinary atau foto Google; tanpa referrer)
          <img src={src} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-foreground text-4xl font-semibold text-background">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 flex items-center justify-center bg-foreground/45 text-background transition-opacity",
            busy ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
          )}
        >
          {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Camera className="h-6 w-6" />}
        </span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT_IMAGES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <h2 className="mt-4 text-[22px] font-semibold tracking-tight text-foreground">{name}</h2>
      <p className="text-sm text-muted-foreground">{profile.email}</p>
      {draft ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-medium text-warning">{t("avatarDraft")}</span>
          <button
            type="button"
            onClick={cancel}
            disabled={busy}
            className="h-8 rounded-[9px] border border-input px-3 text-[13px] font-medium text-foreground hover:bg-muted disabled:opacity-50"
          >
            {t("avatarDraftCancel")}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy}
            className="h-8 rounded-[9px] bg-primary px-3 text-[13px] font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50"
          >
            {busy ? t("uploading") : ta("savePhoto")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mt-3 text-[13px] font-medium text-primary hover:underline"
        >
          {t("changeAvatar")}
        </button>
      )}
      <p className="mt-1 text-xs text-muted-foreground">{t("avatarHint")}</p>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </motion.section>
  );
}

/* ---------- grup: nama ---------- */

export function NameGroup({ profile, onSaved }: { profile: AccountProfile; onSaved: (p: AccountProfile) => void }) {
  const t = useTranslations("Profile.personal");
  const ta = useTranslations("Account.profile");
  const id = useId();
  // kolom baru kosong -> pecah nama lengkap (kata pertama = depan), sama dengan backend
  const [fbFirst, ...fbRest] = (profile.name ?? "").trim().split(/\s+/);
  const initFirst = profile.first_name ?? fbFirst ?? "";
  const initLast = profile.first_name !== null ? (profile.last_name ?? "") : fbRest.join(" ");
  const [first, setFirst] = useState(initFirst);
  const [last, setLast] = useState(initLast);
  const g = useGroupSave(onSaved);
  const dirty = first.trim() !== initFirst || last.trim() !== initLast;

  const submit = () => {
    const e: Record<string, string> = {};
    if (!first.trim()) e.first_name = t("errors.firstNameRequired");
    else if (first.trim().length > FIRST_NAME_MAX) e.first_name = t("errors.tooLong", { max: FIRST_NAME_MAX });
    if (last.trim().length > LAST_NAME_MAX) e.last_name = t("errors.tooLong", { max: LAST_NAME_MAX });
    void g.run(e, () => ({ first_name: first.trim(), last_name: last.trim() }));
  };

  return (
    <GroupForm title={ta("groupName")} footer={ta("groupNameHint")} onSubmit={submit} saving={g.saving} saved={g.saved} dirty={dirty}>
      <Field label={t("firstName")} htmlFor={`${id}-first`} error={g.errors.first_name} required>
        <input
          id={`${id}-first`}
          value={first}
          onChange={(e) => setFirst(e.target.value)}
          maxLength={FIRST_NAME_MAX}
          autoComplete="given-name"
          aria-invalid={!!g.errors.first_name}
          aria-describedby={g.errors.first_name ? `${id}-first-error` : undefined}
          className={fieldClass(!!g.errors.first_name)}
        />
      </Field>
      <Field label={t("lastName")} htmlFor={`${id}-last`} error={g.errors.last_name}>
        <input
          id={`${id}-last`}
          value={last}
          onChange={(e) => setLast(e.target.value)}
          maxLength={LAST_NAME_MAX}
          autoComplete="family-name"
          aria-invalid={!!g.errors.last_name}
          className={fieldClass(!!g.errors.last_name)}
        />
      </Field>
    </GroupForm>
  );
}

/* ---------- grup: data diri ---------- */

export function PersonalGroup({ profile, onSaved }: { profile: AccountProfile; onSaved: (p: AccountProfile) => void }) {
  const t = useTranslations("Profile.personal");
  const ta = useTranslations("Account.profile");
  const id = useId();
  const [birth, setBirth] = useState(profile.birth_date ?? "");
  const [gender, setGender] = useState<"L" | "P" | "">(profile.gender ?? "");
  const g = useGroupSave(onSaved);
  const today = todayIso();
  const dirty = birth !== (profile.birth_date ?? "") || gender !== (profile.gender ?? "");

  const submit = () => {
    const e: Record<string, string> = {};
    if (!birth) e.birth_date = t("errors.birthDateRequired");
    else if (birth > today || birth < "1900-01-01") e.birth_date = t("errors.birthDateRange");
    if (!gender) e.gender = t("errors.genderRequired");
    void g.run(e, () => ({ birth_date: birth, gender: gender as "L" | "P" }));
  };

  return (
    <GroupForm title={ta("groupPersonal")} footer={ta("groupPersonalHint")} onSubmit={submit} saving={g.saving} saved={g.saved} dirty={dirty}>
      <Field label={t("birthDate")} htmlFor={`${id}-birth`} error={g.errors.birth_date} required>
        <BirthDatePicker
          id={`${id}-birth`}
          value={birth}
          min="1900-01-01"
          max={today}
          onChange={setBirth}
          variant="box"
          invalid={!!g.errors.birth_date}
          describedBy={g.errors.birth_date ? `${id}-birth-error` : undefined}
        />
      </Field>
      <Field label={t("gender")} htmlFor={`${id}-gender`} error={g.errors.gender} required>
        <div role="radiogroup" aria-label={t("gender")} className="grid grid-cols-2 gap-2 sm:max-w-xs">
          {(["L", "P"] as const).map((v) => (
            <button
              key={v}
              id={v === "L" ? `${id}-gender` : undefined}
              type="button"
              role="radio"
              aria-checked={gender === v}
              onClick={() => setGender(v)}
              className={cn(
                "h-10 rounded-[10px] border text-[14px] font-medium transition-colors",
                gender === v ? "border-primary bg-primary/10 text-primary" : "border-input bg-background text-foreground hover:bg-muted"
              )}
            >
              {t(v === "L" ? "male" : "female")}
            </button>
          ))}
        </div>
      </Field>
    </GroupForm>
  );
}

/* ---------- grup: kontak ---------- */

export function ContactGroup({ profile, onSaved }: { profile: AccountProfile; onSaved: (p: AccountProfile) => void }) {
  const t = useTranslations("Profile.personal");
  const ta = useTranslations("Account.profile");
  const id = useId();
  // tampil sebagai 08xx; disimpan ternormalisasi 628xx (sama dengan checkout "simpan ke profil")
  const stored = normalizeWaNumber(profile.phone ?? "").replace(/^\+/, "");
  const initial = stored.startsWith("62") ? `0${stored.slice(2)}` : (profile.phone ?? "");
  const [wa, setWa] = useState(initial);
  const g = useGroupSave(onSaved);
  const dirty = wa.trim() !== initial;

  const submit = () => {
    const e: Record<string, string> = {};
    const norm = normalizeWaNumber(wa);
    if (!wa.trim()) e.phone = ta("errors.waRequired");
    else if (!WA_NUMBER.test(norm)) e.phone = ta("errors.waFormat");
    void g.run(e, () => ({ phone: norm }));
  };

  return (
    <GroupForm title={ta("groupContact")} onSubmit={submit} saving={g.saving} saved={g.saved} dirty={dirty}>
      <Field label={t("email")} htmlFor={`${id}-email`} hint={t("emailHint")}>
        <input id={`${id}-email`} type="email" value={profile.email} readOnly disabled className={fieldClass()} />
      </Field>
      <Field label={ta("wa")} htmlFor={`${id}-wa`} error={g.errors.phone} hint={ta("waHint")} required>
        <input
          id={`${id}-wa`}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={wa}
          onChange={(e) => setWa(e.target.value.replace(/[^\d\s+().-]/g, ""))}
          placeholder="081234567890"
          aria-invalid={!!g.errors.phone}
          aria-describedby={g.errors.phone ? `${id}-wa-error` : undefined}
          className={cn(fieldClass(!!g.errors.phone), "font-mono")}
        />
      </Field>
    </GroupForm>
  );
}

/* ---------- grup: identitas (NIK tersamar) ---------- */

export function IdentityGroup({ profile, onSaved }: { profile: AccountProfile; onSaved: (p: AccountProfile) => void }) {
  const ta = useTranslations("Account.profile");
  const id = useId();
  const masked = profile.id_number_masked ?? "";
  const [editing, setEditing] = useState(false);
  const [nik, setNik] = useState("");
  const g = useGroupSave(onSaved);

  const submit = () => {
    const clean = nik.replace(/\s/g, "");
    const e: Record<string, string> = {};
    if (!clean) e.id_number = ta("errors.nikRequired");
    else if (!NIK.test(clean)) e.id_number = ta("errors.nikFormat");
    void g.run(e, () => ({ id_number: clean })).then((ok) => {
      if (ok) {
        setEditing(false);
        setNik("");
      }
    });
  };
  const remove = () =>
    void g.run({}, () => ({ id_number: "" })).then((ok) => {
      if (ok) setEditing(false);
    });

  if (!editing)
    return (
      <InsetGroup
        title={ta("groupIdentity")}
        footer={ta("nikPrivacy")}
        action={
          <p role="status" aria-live="polite" className="text-xs text-success">
            {g.saved ? ta("saved") : ""}
          </p>
        }
      >
        <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-foreground">{ta("nik")}</p>
            <p className="mt-0.5 font-mono text-[15px] tracking-wider text-foreground">
              {masked || <span className="font-sans text-sm tracking-normal text-muted-foreground">{ta("nikEmpty")}</span>}
            </p>
          </div>
          <div className="flex gap-2">
            {masked && (
              <button
                type="button"
                onClick={remove}
                disabled={g.saving}
                className="h-8 rounded-[9px] border border-input px-3 text-[13px] font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                {ta("nikRemove")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="h-8 rounded-[9px] border border-input px-3 text-[13px] font-medium text-foreground hover:bg-muted"
            >
              {masked ? ta("nikChange") : ta("nikAdd")}
            </button>
          </div>
        </div>
      </InsetGroup>
    );

  return (
    <GroupForm title={ta("groupIdentity")} footer={ta("nikPrivacy")} onSubmit={submit} saving={g.saving} saved={g.saved} dirty={!!nik.trim()}>
      <Field label={ta("nik")} htmlFor={`${id}-nik`} error={g.errors.id_number} hint={ta("nikHint")} required>
        <div className="flex gap-2">
          <input
            id={`${id}-nik`}
            inputMode="numeric"
            autoComplete="off"
            value={nik}
            onChange={(e) => setNik(e.target.value.replace(/[^\d\s]/g, "").slice(0, 19))}
            placeholder={masked || "3201234567890001"}
            aria-invalid={!!g.errors.id_number}
            aria-describedby={g.errors.id_number ? `${id}-nik-error` : undefined}
            className={cn(fieldClass(!!g.errors.id_number), "font-mono")}
          />
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setNik("");
              g.setErrors({});
            }}
            className="h-10 shrink-0 rounded-[10px] border border-input px-3 text-[13px] font-medium text-foreground hover:bg-muted"
          >
            {ta("cancel")}
          </button>
        </div>
      </Field>
    </GroupForm>
  );
}
