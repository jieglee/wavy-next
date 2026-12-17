"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { KeyRound, LogOut, Save, UserRound } from "lucide-react";
import { stPatch, stPost, type StaffAccount } from "@/lib/staff-session";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";
import { LoadingState } from "@/components/states/async-states";
import { useStaff, useStaffError } from "@/components/staff/staff-shell";
import { PasswordInput } from "@/components/auth/password-input";

const cardCls = "rounded-xl border border-border bg-background p-4 md:p-5";

/** Akun petugas: ubah nama, ganti kata sandi, keluar. */
export default function StaffAccountPage() {
  const t = useTranslations("StaffWeb.account");
  const { account, signOut } = useStaff();
  if (!account) return <LoadingState rows={3} />;
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
          <UserRound className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground md:text-2xl">{t("title")}</h1>
          <p className="text-xs text-muted-foreground">{account.email}</p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ProfileCard key={account.id} account={account} />
        <PasswordCard />
      </div>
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
    <form onSubmit={save} className={`${cardCls} flex flex-col gap-3`}>
      <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">{t("profile")}</h2>
      <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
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
      <button type="submit" className={`${btn.primary} mt-auto`} disabled={busy || name.trim().length < 2 || name.trim() === account.name}>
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
    <form onSubmit={save} className={`${cardCls} flex flex-col gap-3`}>
      <h2 className="font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">{t("password")}</h2>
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
      <button type="submit" className={`${btn.dark} mt-auto`} disabled={busy || !current || next.length < 8}>
        <KeyRound className="h-4 w-4" />
        {t("changePassword")}
      </button>
    </form>
  );
}
