"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, Eye, EyeOff, Smartphone } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { ApiError, apiPost } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { setStaffSession, type StaffAccount } from "@/lib/staff-session";
import { BackstageAuthLayout, authInputCls, authLabelCls, authSubmitCls } from "@/components/backstage/backstage-auth-layout";

type LoginResponse = { access_token: string; scope: "full" | "sync"; inactive: boolean; staff: StaffAccount };

/** Masuk mode staff web (petugas gate). Akun nonaktif tidak dibuatkan sesi: scan web butuh akun aktif. */
export default function StaffLoginPage() {
  const t = useTranslations("StaffWeb.login");
  return (
    <BackstageAuthLayout title={t("title")} subtitle={t("subtitle")} back={{ href: "/auth/login", label: t("back") }}>
      <Suspense>
        <StaffLoginForm />
      </Suspense>
      <p className="mt-6 flex items-start gap-2 rounded-lg bg-info-subtle px-3 py-2.5 text-xs leading-relaxed text-info">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
        {t("appHint")}
      </p>
    </BackstageAuthLayout>
  );
}

function StaffLoginForm() {
  const t = useTranslations("StaffWeb.login");
  const router = useRouter();
  const reason = useSearchParams().get("reason");
  const errorMessage = useErrorMessage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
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
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor="staff-email" className={authLabelCls}>
          {t("email")}
        </label>
        <input
          id="staff-email"
          type="email"
          autoFocus
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={authInputCls}
        />
      </div>
      <div>
        <label htmlFor="staff-password" className={authLabelCls}>
          {t("password")}
        </label>
        <div className="relative">
          <input
            id="staff-password"
            type={show ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${authInputCls} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label={t(show ? "hidePassword" : "showPassword")}
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {notice && !error && (
        <p role="status" className="rounded-lg bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading || !email || !password} className={authSubmitCls}>
        <ArrowRight className="h-4 w-4" />
        {loading ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
