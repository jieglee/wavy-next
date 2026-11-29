"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError, apiPost } from "@/lib/api";
import { setBackstageSession, type BackstageAccount } from "@/lib/backstage-session";
import type { BackstageRole } from "@/lib/backstage-token";
import { useErrorMessage } from "@/lib/error-message";
import { authInputCls, authLabelCls, authSubmitCls } from "@/components/backstage/backstage-auth-layout";

type Blocked = { code: "ORGANIZER_PENDING" | "ORGANIZER_REJECTED" | "ORGANIZER_SUSPENDED"; reason: string; verified: boolean };

/** Form masuk Backstage. EO dan admin memakai endpoint yang sama (POST /backstage/login) dengan role berbeda. */
export function BackstageLoginForm({ role }: { role: BackstageRole }) {
  const t = useTranslations("Creator.login");
  const router = useRouter();
  const reason = useSearchParams().get("reason");
  const errorMessage = useErrorMessage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<Blocked | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setBlocked(null);
    try {
      const res = await apiPost<{ access_token: string; account: BackstageAccount }>("/backstage/login", { role, email, password });
      setBackstageSession(res.access_token, res.account);
      router.replace("/backstage/dashboard");
    } catch (err) {
      if (err instanceof ApiError && /^ORGANIZER_(PENDING|REJECTED|SUSPENDED)$/.test(err.code ?? "")) {
        setBlocked({
          code: err.code as Blocked["code"],
          reason: typeof err.details.reason === "string" ? err.details.reason : "",
          verified: err.details.email_verified === true,
        });
      } else if (err instanceof ApiError && err.status === 401) setError(t("invalid"));
      else if (err instanceof ApiError && err.status === 429) setError(t("tooMany"));
      else setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const id = (s: string) => `${role}-${s}`;
  const notice = reason === "expired" ? t("expired") : reason === "suspended" ? t("suspendedNow") : reason === "inactive" ? t("inactiveNow") : null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div>
        <label htmlFor={id("email")} className={authLabelCls}>
          {t("email")}
        </label>
        <input
          id={id("email")}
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
        <label htmlFor={id("password")} className={authLabelCls}>
          {t("password")}
        </label>
        <div className="relative">
          <input
            id={id("password")}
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

      {notice && !error && !blocked && (
        <p role="status" className="rounded-lg bg-warning/10 px-3 py-2 text-xs leading-relaxed text-warning">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
      {blocked && <BlockedNotice blocked={blocked} email={email} />}

      <button type="submit" disabled={loading || !email || !password} className={authSubmitCls}>
        <ArrowRight className="h-4 w-4" />
        {loading ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}

function BlockedNotice({ blocked, email }: { blocked: Blocked; email: string }) {
  const t = useTranslations("Creator.login");
  const tone = blocked.code === "ORGANIZER_PENDING" ? "bg-info-subtle text-info" : "bg-destructive/10 text-destructive";
  return (
    <div role="alert" className={`space-y-1.5 rounded-lg px-3 py-2.5 text-xs leading-relaxed ${tone}`}>
      {blocked.code === "ORGANIZER_PENDING" ? (
        blocked.verified ? (
          <p>{t("pendingReview")}</p>
        ) : (
          <>
            <p>{t("pendingVerify")}</p>
            <Link href={`/creator/register?step=verify&email=${encodeURIComponent(email)}`} className="font-semibold underline">
              {t("verifyNow")}
            </Link>
          </>
        )
      ) : blocked.code === "ORGANIZER_REJECTED" ? (
        <>
          <p className="font-semibold">{t("rejected")}</p>
          {blocked.reason && <p>{t("reason", { reason: blocked.reason })}</p>}
          <Link href="/creator/register" className="font-semibold underline">
            {t("registerAgain")}
          </Link>
        </>
      ) : (
        <>
          <p className="font-semibold">{t("suspended")}</p>
          {blocked.reason && <p>{t("reason", { reason: blocked.reason })}</p>}
        </>
      )}
    </div>
  );
}
