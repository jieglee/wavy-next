"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { KeyRound, LogOut, Save } from "lucide-react";
import { stPatch, stPost, type StaffAccount } from "@/lib/staff-session";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { LoadingState } from "@/components/states/async-states";
import { useStaff, useStaffError } from "@/components/staff/staff-shell";
import { PasswordInput } from "@/components/auth/password-input";

const cardCls = "rounded-2xl border border-border bg-background p-5";

/** Akun petugas: ubah nama, ganti kata sandi, keluar. */
export default function StaffAccountPage() {
  const t = useTranslations("StaffWeb.account");
  const { account, signOut } = useStaff();
  if (!account) return <LoadingState rows={3} />;
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{t("title")}</h1>
      <ProfileCard key={account.id} account={account} />
      <PasswordCard />
      <section className={cardCls}>
        <p className="text-sm text-muted-foreground">{t("logoutHint")}</p>
        <button type="button" className={`${btn.danger} mt-3`} onClick={() => signOut()}>
          <LogOut className="h-4 w-4" />
          {t("logout")}
        </button>
      </section>
    </div>
  );
}

function ProfileCard({ account }: { account: StaffAccount }) {
  const t = useTranslations("StaffWeb.account");
  const staffError = useStaffError();
  const { setAccount } = useStaff();
  const [name, setName] = useState(account.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setAccount(await stPatch<StaffAccount>("/staff/me", { name: name.trim() }));
      toast.success(t("saved"));
    } catch (err) {
      setError(staffError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className={`${cardCls} space-y-4`}>
      <h2 className="font-display text-base font-bold text-foreground">{t("profile")}</h2>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className={labelCls}>{t("email")}</dt>
          <dd className="truncate text-foreground">{account.email}</dd>
        </div>
        <div>
          <dt className={labelCls}>{t("organizer")}</dt>
          <dd className="truncate text-foreground">{account.organizer.name}</dd>
        </div>
      </dl>
      <label className="block">
        <span className={labelCls}>{t("name")}</span>
        <input className={inputCls} value={name} minLength={2} maxLength={80} onChange={(e) => setName(e.target.value)} />
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
      <button type="submit" className={btn.primary} disabled={busy || name.trim().length < 2 || name.trim() === account.name}>
        <Save className="h-4 w-4" />
        {t("saveName")}
      </button>
    </form>
  );
}

function PasswordCard() {
  const t = useTranslations("StaffWeb.account");
  const staffError = useStaffError();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await stPost("/staff/me/password", { current_password: current, new_password: next });
      setCurrent("");
      setNext("");
      toast.success(t("passwordChanged"));
    } catch (err) {
      setError(staffError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className={`${cardCls} space-y-4`}>
      <h2 className="font-display text-base font-bold text-foreground">{t("password")}</h2>
      <label className="block">
        <span className={labelCls}>{t("current")}</span>
        <PasswordInput autoComplete="current-password" className={inputCls} value={current} onChange={(e) => setCurrent(e.target.value)} />
      </label>
      <label className="block">
        <span className={labelCls}>{t("new")}</span>
        <PasswordInput autoComplete="new-password" className={inputCls} value={next} onChange={(e) => setNext(e.target.value)} />
        <span className="mt-1 block text-xs text-muted-foreground">{t("newHint")}</span>
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
      <button type="submit" className={btn.dark} disabled={busy || !current || next.length < 8}>
        <KeyRound className="h-4 w-4" />
        {t("changePassword")}
      </button>
    </form>
  );
}
