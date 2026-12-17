"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError, apiPost } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { setStaffSession, type StaffAccount } from "@/lib/staff-session";
import { siteImage } from "@/lib/site-assets";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { WavyIconAnimated } from "@/components/landing/wavy-icon-animated";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { PasswordInput } from "@/components/auth/password-input";

type LoginResponse = { access_token: string; scope: "full" | "sync"; inactive: boolean; staff: StaffAccount };

const inputCls =
  "w-full rounded-lg bg-muted px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:ring-2 focus:ring-primary";
const labelCls = "mb-1.5 block text-sm font-medium text-foreground";

/**
 * Masuk mode staff web (petugas gate). Tampilan sama dengan login pelanggan (panel foto kiri + form kanan),
 * bedanya form email + kata sandi. Akun nonaktif tidak dibuatkan sesi: scan web butuh akun aktif.
 */
export default function StaffLoginPage() {
  const t = useTranslations("StaffWeb.login");
  const router = useRouter();
  const [showBrand, setShowBrand] = useState(false);

  return (
    <div className="flex min-h-screen w-full">
      {/* Panel kiri: full-bleed, background foto (sama dengan login pelanggan) */}
      <div
        className="relative hidden w-[55%] items-center justify-center overflow-hidden md:flex"
        style={{ backgroundImage: `url(${siteImage("login-otp")})`, backgroundSize: "cover", backgroundPosition: "center" }}
      >
        <motion.div layout className="relative z-10 flex items-center gap-3">
          <motion.div layout transition={{ duration: 0.6, ease: "easeOut" }}>
            <WavyIconAnimated size={48} color="var(--primary-foreground)" drawDuration={1.1} onFirstDrawComplete={() => setShowBrand(true)} />
          </motion.div>
          <AnimatePresence>
            {showBrand && (
              <motion.span
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="font-display text-4xl font-bold tracking-tight text-primary-foreground drop-shadow-lg"
              >
                Wavy
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Panel kanan: form */}
      <div className="flex w-full flex-col bg-background px-8 sm:px-16 md:w-[45%] md:px-20">
        <div className="flex items-center justify-between gap-3 pt-6">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("backShort")}
          </button>
          <LocaleToggle />
        </div>
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-sm pb-10">
            <div className="mb-6 flex items-center gap-2">
              <WavyIcon size={28} />
              <span className="font-display text-xl font-bold tracking-tight text-foreground">Wavy</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-foreground">{t("title")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{t("subtitle")}</p>
            <Suspense>
              <StaffLoginForm />
            </Suspense>
            <p className="mt-6 text-xs leading-relaxed text-muted-foreground">{t("appHint")}</p>
          </div>
        </div>
        {/* jalan ke login pelanggan & panel admin, sama dengan kaki halaman login pelanggan */}
        <div className="flex justify-center gap-4 pb-6 text-center">
          <Link href="/auth/login" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {t("customerPortal")}
          </Link>
          <Link href="/admin/login" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            {t("adminPortal")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function StaffLoginForm() {
  const t = useTranslations("StaffWeb.login");
  const router = useRouter();
  const reason = useSearchParams().get("reason");
  const errorMessage = useErrorMessage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiPost<LoginResponse>("/staff/login", { email, password });
      if (res.inactive || res.scope !== "full") {
        setError(t("inactive"));
        return;
      }
      setStaffSession(res.access_token, res.staff);
      router.replace("/staff");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setError(t("invalid"));
      else if (err instanceof ApiError && err.status === 429) setError(t("tooMany"));
      else setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const notice = reason === "expired" ? t("expired") : reason === "inactive" ? t("inactive") : null;

  return (
    <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="staff-email" className={labelCls}>
          {t("email")}
        </label>
        <input
          id="staff-email"
          type="email"
          autoFocus
          required
          autoComplete="username"
          placeholder={t("emailPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputCls}
        />
      </div>
      <div>
        <label htmlFor="staff-password" className={labelCls}>
          {t("password")}
        </label>
        <PasswordInput
          id="staff-password"
          required
          autoComplete="current-password"
          placeholder={t("passwordPlaceholder")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
        />
      </div>
      {notice && !error && (
        <p role="status" className="rounded-lg bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading || !email || !password}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100"
      >
        <ArrowRight className="h-4 w-4" />
        {loading ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
