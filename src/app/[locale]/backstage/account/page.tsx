"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { KeyRound, UserRound } from "lucide-react";
import { ApiError } from "@/lib/api";
import { bsGet, bsPatch, bsPost, setBackstageAccount, type BackstageAccount } from "@/lib/backstage-session";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";
import { useAdminError } from "@/hooks/use-admin-error";
import { AsyncContent } from "@/components/states/async-states";
import { AdminPageHeader, btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { OrganizerProfileForm } from "@/components/backstage/organizer-profile-form";
import type { OrganizerProfile } from "@/lib/organizer-profile";
import { PasswordInput } from "@/components/auth/password-input";

/**
 * Pengaturan akun. EO: profil publik (gaya Loket, data sama dengan /organizer/:slug) + ubah password.
 * Admin: profil + ubah password seperti sebelumnya. DESIGN §4 Column.
 */
export default function BackstageAccountPage() {
  const t = useTranslations("Backstage.account");
  const session = useBackstageSession();
  const ready = session.ready;
  const isOrganizer = session.role === "organizer";
  const me = useApiResource(ready && !isOrganizer ? "bs-account" : null, () => bsGet<BackstageAccount>("/backstage/me"));
  const profile = useApiResource(ready && isOrganizer ? "bs-profile" : null, () => bsGet<OrganizerProfile>("/backstage/profile"));
  useBackstageUnauthorized(me.error ?? profile.error);

  if (ready && isOrganizer) {
    return (
      <AsyncContent resource={profile} isEmpty={() => false}>
        {(p) => (
          <div className="grid gap-6">
            <OrganizerProfileForm profile={p} onChange={(next) => profile.mutate(() => next)} />
            <div className="max-w-3xl">
              <PasswordCard />
            </div>
          </div>
        )}
      </AsyncContent>
    );
  }

  return (
    <>
      <AdminPageHeader title={t("title")} description={t("subtitle")} />
      <AsyncContent resource={me} isEmpty={() => false}>
        {(acc) => (
          <div className="grid max-w-3xl grid-cols-1 gap-6">
            <ProfileCard account={acc} onSaved={me.reload} />
            <PasswordCard />
          </div>
        )}
      </AsyncContent>
    </>
  );
}

function Card({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-background p-4 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 text-muted-foreground">{icon}</span>
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{title}</h2>
          <p className="text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function ProfileCard({ account, onSaved }: { account: BackstageAccount; onSaved: () => void }) {
  const t = useTranslations("Backstage.account");
  const backstageError = useAdminError();
  const eo = account.role === "organizer" ? account.organizer : undefined;
  const [name, setName] = useState(account.name);
  const [whatsapp, setWhatsapp] = useState(eo?.whatsapp ?? "");
  const [eventTypes, setEventTypes] = useState(eo?.event_types ?? "");
  const [social, setSocial] = useState(eo?.social_link ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError(t("errName"));
    setSaving(true);
    setError(null);
    try {
      const body = eo
        ? { name: name.trim(), whatsapp: whatsapp.trim(), event_types: eventTypes.trim(), social_link: social.trim() }
        : { name: name.trim() };
      const updated = await bsPatch<BackstageAccount>("/backstage/me", body);
      setBackstageAccount(updated);
      toast.success(t("saved"));
      onSaved();
    } catch (err) {
      setError(backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card icon={<UserRound className="h-5 w-5" />} title={t("profileTitle")} hint={t("profileHint")}>
      <form onSubmit={save} noValidate className="space-y-4">
        <div>
          <p className={labelCls}>{t("email")}</p>
          <p className="font-mono text-sm text-foreground">{account.email}</p>
        </div>
        <div>
          <label htmlFor="acc-name" className={labelCls}>
            {eo ? t("organizerName") : t("name")}
          </label>
          <input id="acc-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </div>
        {eo && (
          <>
            <div>
              <label htmlFor="acc-wa" className={labelCls}>
                {t("whatsapp")}
              </label>
              <input id="acc-wa" type="tel" className={`${inputCls} font-mono`} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} />
            </div>
            <div>
              <label htmlFor="acc-types" className={labelCls}>
                {t("eventTypes")}
              </label>
              <textarea id="acc-types" rows={2} className={inputCls} value={eventTypes} onChange={(e) => setEventTypes(e.target.value)} maxLength={300} />
            </div>
            <div>
              <label htmlFor="acc-social" className={labelCls}>
                {t("socialLink")}
              </label>
              <input id="acc-social" type="url" className={inputCls} value={social} onChange={(e) => setSocial(e.target.value)} placeholder="https://" />
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className={btn.primary}>
            {saving ? t("saving") : t("save")}
          </button>
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const t = useTranslations("Backstage.account");
  const backstageError = useAdminError();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) return setError(t("errPassword"));
    if (next !== confirm) return setError(t("errConfirm"));
    setSaving(true);
    setError(null);
    try {
      await bsPost("/backstage/me/password", { current_password: current, new_password: next });
      toast.success(t("passwordSaved"));
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof ApiError && err.code === "WRONG_PASSWORD" ? t("errCurrent") : backstageError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card icon={<KeyRound className="h-5 w-5" />} title={t("passwordTitle")} hint={t("passwordHint")}>
      <form onSubmit={save} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(
          [
            ["acc-pw-current", t("currentPassword"), current, setCurrent, "current-password"],
            ["acc-pw-new", t("newPassword"), next, setNext, "new-password"],
            ["acc-pw-confirm", t("confirmPassword"), confirm, setConfirm, "new-password"],
          ] as const
        ).map(([id, label, value, setter, auto]) => (
          <div key={id}>
            <label htmlFor={id} className={labelCls}>
              {label}
            </label>
            <PasswordInput id={id} autoComplete={auto} className={inputCls} value={value} onChange={(e) => setter(e.target.value)} />
          </div>
        ))}
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive sm:col-span-3">
            {error}
          </p>
        )}
        <div className="flex justify-end sm:col-span-3">
          <button type="submit" disabled={saving || !current || !next} className={btn.dark}>
            {saving ? t("saving") : t("changePassword")}
          </button>
        </div>
      </form>
    </Card>
  );
}
