"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { BadgeCheck, Camera, ChevronDown, ImagePlus, Loader2, UserRound } from "lucide-react";
import { ApiError } from "@/lib/api";
import { Link } from "@/i18n/navigation";
import { bsGet, bsPatch, bsPut, setBackstageAccount, type BackstageAccount } from "@/lib/backstage-session";
import { ACCEPT_IMAGES, uploadImage } from "@/lib/upload";
import { ABOUT_MAX, SLUG_RE, organizerPath, type OrganizerProfile } from "@/lib/organizer-profile";
import { useAdminError } from "@/hooks/use-admin-error";
import { useUploadError } from "@/components/backstage/image-field";
import { blueButton } from "@/components/backstage/finance-ui";
import { cn } from "@/lib/utils";

const input =
  "w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-info focus:ring-2 focus:ring-info/20 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground";
const border = (err?: string) => (err ? "border-destructive" : "border-input");

type Field = "name" | "whatsapp" | "address" | "about" | "featured_event_id" | "twitter" | "instagram" | "facebook_url";
type Errors = Partial<Record<Field | "slug", string>>;

const TWITTER_RE = /^[A-Za-z0-9_]{0,15}$/;
const INSTAGRAM_RE = /^[A-Za-z0-9._]{0,30}$/;
const FACEBOOK_RE = /^https:\/\/(www\.|m\.|web\.)?(facebook|fb)\.com\/.+/i;
const PHONE_RE = /^\+?[0-9 -]{8,20}$/;

/**
 * Pengaturan Akun EO (gaya Loket): banner, foto profil, tautan singkat, dan informasi profil publik.
 * Semua data dari/ke GET|PUT /backstage/profile — sumber yang sama dengan halaman profil publik /organizer/:slug.
 * Foto & banner langsung tersimpan setelah diunggah (PATCH /backstage/profile/images).
 */
export function OrganizerProfileForm({ profile, onChange }: { profile: OrganizerProfile; onChange: (p: OrganizerProfile) => void }) {
  const t = useTranslations("Backstage.account.eo");
  const backstageError = useAdminError();
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;

  const [name, setName] = useState(profile.name);
  const [whatsapp, setWhatsapp] = useState(profile.whatsapp);
  const [phoneOpen, setPhoneOpen] = useState(!!profile.whatsapp);
  const [address, setAddress] = useState(profile.address);
  const [about, setAbout] = useState(profile.about);
  const [featured, setFeatured] = useState(profile.featured_event_id ? String(profile.featured_event_id) : "");
  const [twitter, setTwitter] = useState(profile.twitter);
  const [instagram, setInstagram] = useState(profile.instagram);
  const [facebook, setFacebook] = useState(profile.facebook_url);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  function validate(): Errors {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = t("errName");
    if (whatsapp.trim() && !PHONE_RE.test(whatsapp.trim())) e.whatsapp = t("errPhone");
    if (about.trim().length > ABOUT_MAX) e.about = t("errAbout", { max: ABOUT_MAX });
    if (!TWITTER_RE.test(twitter.trim().replace(/^@/, ""))) e.twitter = t("errTwitter");
    if (!INSTAGRAM_RE.test(instagram.trim().replace(/^@/, ""))) e.instagram = t("errInstagram");
    if (facebook.trim() && !FACEBOOK_RE.test(facebook.trim())) e.facebook_url = t("errFacebook");
    return e;
  }

  async function save(ev: FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-profile-form] [aria-invalid='true']")?.focus());
      return;
    }
    setSaving(true);
    try {
      const saved = await bsPut<OrganizerProfile>("/backstage/profile", {
        name: name.trim(),
        whatsapp: whatsapp.trim(),
        address: address.trim(),
        about: about.trim(),
        featured_event_id: featured ? Number(featured) : null,
        twitter: twitter.trim(),
        instagram: instagram.trim(),
        facebook_url: facebook.trim(),
      });
      onChange(saved);
      setTwitter(saved.twitter);
      setInstagram(saved.instagram);
      // nama EO juga tampil di sidebar Backstage
      bsGet<BackstageAccount>("/backstage/me").then(setBackstageAccount, () => undefined);
      toast.success(t("saved"));
    } catch (err) {
      const field = err instanceof ApiError ? (err.details?.field as Field | undefined) : undefined;
      if (field) setErrors({ [field]: backstageError(err) });
      else toast.error(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} noValidate data-profile-form className="rounded-lg border border-border bg-background">
      <ProfileImages profile={profile} onChange={onChange} />

      <div className="grid gap-6 px-4 pb-8 pt-6 sm:px-8">
        <ShortLink profile={profile} onChange={onChange} />

        <Row id={id("name")} label={t("name")} error={errors.name} helper={t("nameHelp")}>
          <input
            id={id("name")}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? `${id("name")}-error` : `${id("name")}-help`}
            className={cn(input, border(errors.name))}
          />
        </Row>

        <Row label={t("email")}>
          <p className="flex flex-wrap items-center gap-2 py-2 text-sm text-foreground">
            <span className="break-all">{profile.email}</span>
            {profile.email_verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                <BadgeCheck className="size-3.5" aria-hidden />
                {t("verified")}
              </span>
            )}
          </p>
        </Row>

        <Row id={phoneOpen ? id("phone") : undefined} label={t("phone")} error={errors.whatsapp}>
          {phoneOpen ? (
            <input
              id={id("phone")}
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              maxLength={20}
              autoComplete="tel"
              aria-invalid={!!errors.whatsapp}
              aria-describedby={errors.whatsapp ? `${id("phone")}-error` : undefined}
              className={cn(input, border(errors.whatsapp))}
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setPhoneOpen(true);
                requestAnimationFrame(() => document.getElementById(id("phone"))?.focus());
              }}
              className="py-2 text-sm font-semibold text-info hover:underline"
            >
              {t("add")}
            </button>
          )}
        </Row>

        <Row id={id("address")} label={t("address")} error={errors.address}>
          <input
            id={id("address")}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            maxLength={300}
            aria-invalid={!!errors.address}
            className={cn(input, border(errors.address))}
          />
        </Row>

        <Row id={id("about")} label={t("about")} error={errors.about} counter={`${about.length}/${ABOUT_MAX}`}>
          <textarea
            id={id("about")}
            rows={5}
            value={about}
            onChange={(e) => setAbout(e.target.value.slice(0, ABOUT_MAX))}
            maxLength={ABOUT_MAX}
            aria-invalid={!!errors.about}
            className={cn(input, "resize-y", border(errors.about))}
          />
        </Row>

        <Row id={id("featured")} label={t("featured")} error={errors.featured_event_id}>
          <div className="relative">
            <select
              id={id("featured")}
              value={featured}
              onChange={(e) => setFeatured(e.target.value)}
              aria-invalid={!!errors.featured_event_id}
              className={cn(input, "cursor-pointer appearance-none pr-9", !featured && "text-muted-foreground", border(errors.featured_event_id))}
            >
              <option value="">{t("featuredPlaceholder")}</option>
              {profile.events.map((e) => (
                <option key={e.id} value={e.id} className="text-foreground">
                  {e.title}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          </div>
        </Row>

        <Row id={id("twitter")} label={t("twitter")} error={errors.twitter}>
          <input
            id={id("twitter")}
            value={twitter}
            onChange={(e) => setTwitter(e.target.value)}
            maxLength={16}
            placeholder="@"
            autoComplete="off"
            aria-invalid={!!errors.twitter}
            aria-describedby={errors.twitter ? `${id("twitter")}-error` : undefined}
            className={cn(input, border(errors.twitter))}
          />
        </Row>

        <Row id={id("instagram")} label={t("instagram")} error={errors.instagram}>
          <input
            id={id("instagram")}
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            maxLength={31}
            placeholder="@"
            autoComplete="off"
            aria-invalid={!!errors.instagram}
            aria-describedby={errors.instagram ? `${id("instagram")}-error` : undefined}
            className={cn(input, border(errors.instagram))}
          />
        </Row>

        <Row id={id("facebook")} label={t("facebook")} error={errors.facebook_url}>
          <input
            id={id("facebook")}
            type="url"
            value={facebook}
            onChange={(e) => setFacebook(e.target.value)}
            maxLength={300}
            placeholder={t("facebookPlaceholder")}
            aria-invalid={!!errors.facebook_url}
            aria-describedby={errors.facebook_url ? `${id("facebook")}-error` : undefined}
            className={cn(input, border(errors.facebook_url))}
          />
        </Row>
      </div>

      <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-lg border-t border-border bg-background/95 px-4 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-sm text-muted-foreground">{t("footer")}</p>
        <button type="submit" disabled={saving} className={cn(blueButton, "w-full sm:w-auto sm:min-w-32")}>
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {saving ? t("saving") : t("save")}
        </button>
      </div>
    </form>
  );
}

/** Baris form: label kiri (desktop) / atas (HP), isi kanan. */
function Row({
  id,
  label,
  helper,
  error,
  counter,
  children,
}: {
  id?: string;
  label: string;
  helper?: string;
  error?: string;
  counter?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-6">
      {id ? (
        <label htmlFor={id} className="pt-2 text-sm font-semibold text-foreground/80">
          {label}
        </label>
      ) : (
        <p className="pt-2 text-sm font-semibold text-foreground/80">{label}</p>
      )}
      <div className="min-w-0">
        {children}
        {(error || helper || counter) && (
          <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-5">
            {error ? (
              <p id={id ? `${id}-error` : undefined} className="text-destructive">
                {error}
              </p>
            ) : (
              <p id={id ? `${id}-help` : undefined} className="text-muted-foreground">
                {helper}
              </p>
            )}
            {counter && <span className="shrink-0 text-muted-foreground">{counter}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────── Tautan singkat profil ───────────── */

function ShortLink({ profile, onChange }: { profile: OrganizerProfile; onChange: (p: OrganizerProfile) => void }) {
  const t = useTranslations("Backstage.account.eo");
  const locale = useLocale();
  const backstageError = useAdminError();
  const inputId = useId();
  const [slug, setSlug] = useState(profile.slug ?? "");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [origin, setOrigin] = useState("");
  // origin hanya tersedia di browser
  useEffect(() => {
    const frame = requestAnimationFrame(() => setOrigin(window.location.origin));
    return () => cancelAnimationFrame(frame);
  }, []);

  const prefix = `${origin}/${locale}/organizer/`;
  const path = organizerPath(profile);
  const fullUrl = `${origin}/${locale}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }

  async function saveSlug() {
    const next = slug.trim().toLowerCase();
    if (!SLUG_RE.test(next)) return setError(t("errSlug"));
    setError(undefined);
    setSaving(true);
    try {
      const saved = await bsPut<OrganizerProfile>("/backstage/profile/slug", { slug: next });
      onChange(saved);
      setSlug(saved.slug ?? "");
      toast.success(t("slugSaved"));
    } catch (err) {
      setError(err instanceof ApiError && err.code === "SLUG_TAKEN" ? t("errSlugTaken") : err instanceof ApiError && err.code === "SLUG_LOCKED" ? t("slugLocked") : backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Row id={inputId} label={t("shortLink")} error={error} helper={profile.slug_locked ? t("slugLocked") : t("slugOnce")}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <div className={cn("flex min-w-0 flex-1 items-stretch overflow-hidden rounded-md border bg-background focus-within:border-info focus-within:ring-2 focus-within:ring-info/20", border(error))}>
          <span className="hidden max-w-[55%] items-center truncate border-r border-border bg-surface px-3 text-sm text-muted-foreground sm:flex">{prefix}</span>
          <input
            id={inputId}
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))}
            disabled={profile.slug_locked}
            aria-invalid={!!error}
            aria-describedby={error ? `${inputId}-error` : `${inputId}-help`}
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-foreground outline-none disabled:cursor-not-allowed disabled:text-muted-foreground"
          />
        </div>
        <button
          type="button"
          onClick={saveSlug}
          disabled={profile.slug_locked || saving || slug === (profile.slug ?? "")}
          className={cn(blueButton, "px-5 py-2")}
        >
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {t("saveSlug")}
        </button>
      </div>
      <div className="mt-2 flex gap-4 text-sm font-semibold">
        <button type="button" onClick={copy} className="text-info hover:underline">
          {t("copy")}
        </button>
        <Link href={path} target="_blank" className="text-primary hover:underline">
          {t("viewProfile")}
        </Link>
      </div>
    </Row>
  );
}

/* ───────────── Banner & foto profil ───────────── */

function ProfileImages({ profile, onChange }: { profile: OrganizerProfile; onChange: (p: OrganizerProfile) => void }) {
  const t = useTranslations("Backstage.account.eo");
  const uploadError = useUploadError();
  const bannerRef = useRef<HTMLInputElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ avatar?: string; banner?: string }>({});
  const [busy, setBusy] = useState<"avatar" | "banner" | null>(null);

  async function pick(kind: "avatar" | "banner", file: File | undefined) {
    if (!file) return;
    const local = URL.createObjectURL(file);
    setPreview((p) => ({ ...p, [kind]: local }));
    setBusy(kind);
    try {
      const up = await uploadImage(file, "organizer");
      const saved = await bsPatch<OrganizerProfile>("/backstage/profile/images", { [`${kind}_url`]: up.url });
      onChange(saved);
      toast.success(kind === "avatar" ? t("avatarSaved") : t("bannerSaved"));
    } catch (err) {
      toast.error(uploadError(err));
    } finally {
      setPreview((p) => ({ ...p, [kind]: undefined }));
      URL.revokeObjectURL(local);
      setBusy(null);
    }
  }

  const banner = preview.banner ?? profile.banner_url;
  const avatar = preview.avatar ?? profile.avatar_url;

  return (
    <div>
      <div className="relative aspect-[3/1] w-full overflow-hidden rounded-t-lg bg-gradient-to-r from-info/25 via-info-subtle to-primary/25 sm:aspect-[4/1]">
        {banner ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary/obyek lokal, ukuran bebas
          <img src={banner} alt={t("bannerAlt")} className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-info/60" aria-hidden>
            <ImagePlus className="size-10" strokeWidth={1.5} />
          </div>
        )}
        <input ref={bannerRef} type="file" accept={ACCEPT_IMAGES} className="sr-only" tabIndex={-1} onChange={(e) => { pick("banner", e.target.files?.[0]); e.target.value = ""; }} />
        <button
          type="button"
          onClick={() => bannerRef.current?.click()}
          disabled={busy !== null}
          aria-label={t("changeBanner")}
          className="absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md transition hover:bg-background disabled:opacity-60"
        >
          {busy === "banner" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />}
        </button>
      </div>
      <div className="px-4 sm:px-8">
        <div className="relative -mt-10 inline-block sm:-mt-12">
          <span className="flex size-20 items-center justify-center overflow-hidden rounded-full border-4 border-background bg-muted text-muted-foreground shadow-sm sm:size-24">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary/obyek lokal
              <img src={avatar} alt={t("avatarAlt")} className="size-full object-cover" />
            ) : (
              <UserRound className="size-10" aria-hidden />
            )}
          </span>
          <input ref={avatarRef} type="file" accept={ACCEPT_IMAGES} className="sr-only" tabIndex={-1} onChange={(e) => { pick("avatar", e.target.files?.[0]); e.target.value = ""; }} />
          <button
            type="button"
            onClick={() => avatarRef.current?.click()}
            disabled={busy !== null}
            aria-label={t("changeAvatar")}
            className="absolute bottom-0 right-0 flex size-8 items-center justify-center rounded-full bg-info text-info-foreground shadow-md transition hover:bg-info/90 disabled:opacity-60"
          >
            {busy === "avatar" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Camera className="size-3.5" aria-hidden />}
          </button>
        </div>
      </div>
    </div>
  );
}
