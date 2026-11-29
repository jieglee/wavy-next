"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2, Eye, EyeOff, MailCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { ApiError, apiPost } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { cn } from "@/lib/utils";
import {
  BackstageAuthLayout,
  authInputCls,
  authLabelCls,
  authSubmitCls,
} from "@/components/backstage/backstage-auth-layout";

type Step = "form" | "verify" | "done";
type Form = {
  organizer_name: string;
  email: string;
  password: string;
  confirm: string;
  whatsapp: string;
  event_types: string;
  social_link: string;
};
const empty: Form = { organizer_name: "", email: "", password: "", confirm: "", whatsapp: "", event_types: "", social_link: "" };
type FieldErrors = Partial<Record<keyof Form, string>>;

const RESEND_SECONDS = 60;

export default function CreatorRegisterPage() {
  return (
    <Suspense>
      <Register />
    </Suspense>
  );
}

/** Daftar EO 2 tahap (PLAN-v3 §2): data EO -> OTP email -> menunggu persetujuan admin. */
function Register() {
  const t = useTranslations("Creator.register");
  const params = useSearchParams();
  const [step, setStep] = useState<Step>(params.get("step") === "verify" && params.get("email") ? "verify" : "form");
  const [email, setEmail] = useState(params.get("email") ?? "");

  const steps: { key: Step; label: string }[] = [
    { key: "form", label: t("stepData") },
    { key: "verify", label: t("stepVerify") },
    { key: "done", label: t("stepReview") },
  ];
  const current = steps.findIndex((s) => s.key === step);

  return (
    <BackstageAuthLayout
      wide
      title={step === "done" ? t("doneTitle") : t("title")}
      subtitle={step === "form" ? t("subtitle") : step === "verify" ? t("verifySubtitle", { email }) : undefined}
      back={{ href: "/creator", label: t("backCreator") }}
    >
      <ol className="mb-5 grid grid-cols-3 gap-2" aria-label={t("progress")}>
        {steps.map((s, i) => (
          <li key={s.key} aria-current={i === current ? "step" : undefined} className="min-w-0">
            <div className={cn("h-1 rounded-full", i <= current ? "bg-primary" : "bg-muted")} />
            <p className={cn("mt-1.5 truncate font-mono text-[10px] uppercase tracking-widest", i === current ? "text-foreground" : "text-muted-foreground")}>
              {i + 1}. {s.label}
            </p>
          </li>
        ))}
      </ol>
      {step === "form" && (
        <RegisterForm
          onSent={(e) => {
            setEmail(e);
            setStep("verify");
          }}
        />
      )}
      {step === "verify" && <VerifyEmail email={email} onVerified={() => setStep("done")} onChangeEmail={() => setStep("form")} />}
      {step === "done" && <Done />}
    </BackstageAuthLayout>
  );
}

function RegisterForm({ onSent }: { onSent: (email: string) => void }) {
  const t = useTranslations("Creator.register");
  const errorMessage = useErrorMessage();
  const [form, setForm] = useState<Form>(empty);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((x) => ({ ...x, [key]: undefined }));
  };

  function validate(): FieldErrors {
    const out: FieldErrors = {};
    if (form.organizer_name.trim().length < 2) out.organizer_name = t("errName");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) out.email = t("errEmail");
    if (form.password.length < 8) out.password = t("errPassword");
    if (form.confirm !== form.password) out.confirm = t("errConfirm");
    if (!/^\+?[0-9 -]{8,20}$/.test(form.whatsapp.trim())) out.whatsapp = t("errWhatsapp");
    if (!form.event_types.trim()) out.event_types = t("errEventTypes");
    if (form.social_link.trim() && !/^https?:\/\/\S+$/.test(form.social_link.trim())) out.social_link = t("errLink");
    return out;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = validate();
    setErrors(v);
    setError(null);
    if (Object.keys(v).length) return;
    setLoading(true);
    const email = form.email.trim().toLowerCase();
    try {
      await apiPost("/auth/organizer/register", {
        organizer_name: form.organizer_name.trim(),
        email,
        password: form.password,
        whatsapp: form.whatsapp.trim(),
        event_types: form.event_types.trim(),
        social_link: form.social_link.trim(),
      });
      onSent(email);
    } catch (err) {
      if (err instanceof ApiError && err.code === "EMAIL_TAKEN") setErrors({ email: t("errTaken") });
      else if (err instanceof ApiError && err.code === "VALIDATION_ERROR" && typeof err.details.field === "string" && err.details.field in empty)
        setErrors({ [err.details.field]: err.message } as FieldErrors);
      else if (err instanceof ApiError && err.status === 429) setError(t("tooMany"));
      else setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const field = (key: keyof Form, label: string, input: React.ReactNode, hint?: string) => (
    <div>
      <label htmlFor={`reg-${key}`} className={authLabelCls}>
        {label}
      </label>
      {input}
      {errors[key] ? (
        <p id={`reg-${key}-err`} className="mt-1 text-xs text-destructive">
          {errors[key]}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
  const inputProps = (key: keyof Form) => ({
    id: `reg-${key}`,
    value: form[key],
    onChange: set(key),
    "aria-invalid": !!errors[key] || undefined,
    "aria-describedby": errors[key] ? `reg-${key}-err` : undefined,
    // sedikit lebih ramping dari input auth standar supaya form pendaftaran tidak terlalu panjang
    className: cn(authInputCls, "py-2.5", errors[key] && "ring-2 ring-destructive/40"),
  });

  // field berpasangan 2 kolom mulai sm (mobile tetap 1 kolom)
  const row = "grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2 sm:gap-4";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3.5">
      <div className={row}>
        {field("organizer_name", t("name"), <input {...inputProps("organizer_name")} autoComplete="organization" maxLength={120} />)}
        {field("email", t("email"), <input {...inputProps("email")} type="email" autoComplete="email" />, t("emailHint"))}
      </div>
      <div className={row}>
        {field(
          "password",
          t("password"),
          <div className="relative">
            <input {...inputProps("password")} type={show ? "text" : "password"} autoComplete="new-password" className={cn(inputProps("password").className, "pr-11")} />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={t(show ? "hidePassword" : "showPassword")}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>,
          t("passwordHint")
        )}
        {field("confirm", t("confirm"), <input {...inputProps("confirm")} type={show ? "text" : "password"} autoComplete="new-password" />)}
      </div>
      <div className={row}>
        {field("whatsapp", t("whatsapp"), <input {...inputProps("whatsapp")} type="tel" inputMode="tel" autoComplete="tel" className={cn(inputProps("whatsapp").className, "font-mono")} />)}
        {field("social_link", t("socialLink"), <input {...inputProps("social_link")} type="url" inputMode="url" placeholder="https://" />, t("optional"))}
      </div>
      {field("event_types", t("eventTypes"), <textarea {...inputProps("event_types")} rows={2} maxLength={300} className={cn(inputProps("event_types").className, "resize-none")} />, t("eventTypesHint"))}

      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading} className={authSubmitCls}>
        <ArrowRight className="h-4 w-4" />
        {loading ? t("submitting") : t("submit")}
      </button>
      <p className="text-center text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link href="/creator/login" className="font-semibold text-primary hover:underline">
          {t("loginLink")}
        </Link>
      </p>
    </form>
  );
}

function VerifyEmail({ email, onVerified, onChangeEmail }: { email: string; onVerified: () => void; onChangeEmail: () => void }) {
  const t = useTranslations("Creator.register");
  const errorMessage = useErrorMessage();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError(t("errCode"));
    setLoading(true);
    setError(null);
    try {
      await apiPost("/auth/organizer/verify-email", { email, code });
      onVerified();
    } catch (err) {
      if (err instanceof ApiError && err.code === "INVALID_OTP") setError(t("errCodeWrong"));
      else if (err instanceof ApiError && err.code === "ORGANIZER_NOT_PENDING") setError(t("errNotPending"));
      else if (err instanceof ApiError && err.status === 429) setError(t("tooMany"));
      else setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    setError(null);
    setInfo(null);
    try {
      await apiPost("/auth/organizer/resend-otp", { email });
      setInfo(t("resent"));
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? t("tooMany") : errorMessage(err));
    }
  }

  return (
    <form onSubmit={verify} noValidate className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-lg bg-info-subtle px-3 py-3 text-sm text-info">
        <MailCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{t("verifyInfo")}</p>
      </div>
      <div>
        <label htmlFor="reg-code" className={authLabelCls}>
          {t("code")}
        </label>
        <input
          id="reg-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={6}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
            setError(null);
          }}
          className={cn(authInputCls, "text-center font-mono text-2xl tracking-[0.5em]")}
          aria-invalid={!!error || undefined}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}
      {info && (
        <p role="status" className="text-xs text-success">
          {info}
        </p>
      )}
      <button type="submit" disabled={loading || code.length !== 6} className={authSubmitCls}>
        <ArrowRight className="h-4 w-4" />
        {loading ? t("verifying") : t("verify")}
      </button>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <button type="button" onClick={onChangeEmail} className="font-semibold text-muted-foreground hover:text-foreground">
          {t("changeData")}
        </button>
        <button type="button" onClick={resend} disabled={cooldown > 0} className="font-semibold text-primary disabled:text-muted-foreground">
          {cooldown > 0 ? t("resendIn", { seconds: cooldown }) : t("resend")}
        </button>
      </div>
    </form>
  );
}

function Done() {
  const t = useTranslations("Creator.register");
  return (
    <div className="flex flex-col items-start gap-4">
      <div className="flex items-start gap-3 rounded-lg bg-success/10 px-3 py-3 text-sm text-success">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{t("doneInfo")}</p>
      </div>
      <p className="text-sm text-muted-foreground">{t("doneNext")}</p>
      <Link href="/creator/login" className={cn(authSubmitCls, "mt-0")}>
        {t("toLogin")}
      </Link>
    </div>
  );
}
