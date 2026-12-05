"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { BadgeCheck, Info, Link2, Loader2, ShieldAlert, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { parseWebsiteUrl, verifyEventUrl, type VerifyResult } from "@/lib/verify-event";
import { cn } from "@/lib/utils";

const EXAMPLES = ["widget.loket.com/widget/...", "loket.com/event-list", "westifestadiumshowjkt.com"];

/** Kartu "Verifikasi tautan halaman penjualan": input URL + tombol, hasil verifikasi, dan chip contoh URL. */
export function VerifyUrlCard() {
  const t = useTranslations("VerifyEvent");
  const [value, setValue] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [inputError, setInputError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const errorId = useId();
  const infoId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (checking) return;
    setResult(null);
    const url = parseWebsiteUrl(value);
    if (!url) {
      setInputError(t("invalid"));
      inputRef.current?.focus();
      return;
    }
    setInputError("");
    setChecking(true);
    try {
      setResult(await verifyEventUrl(url, window.location.host));
    } finally {
      setChecking(false);
    }
  }

  function pickExample(url: string) {
    setValue(url);
    setInputError("");
    setResult(null);
    inputRef.current?.focus();
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-xl shadow-info/10 sm:p-7">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold text-foreground sm:text-lg">{t("cardTitle")}</h2>
        <span className="group relative inline-flex">
          <button
            type="button"
            aria-label={t("info")}
            aria-describedby={infoId}
            className="rounded-full text-muted-foreground transition-colors hover:text-info focus-visible:text-info focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info/40"
          >
            <Info className="size-4" aria-hidden />
          </button>
          <span
            id={infoId}
            role="tooltip"
            className="pointer-events-none absolute right-0 top-full z-20 mt-2 w-60 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 rounded-lg bg-foreground px-3 py-2 text-xs leading-5 text-background opacity-0 shadow-lg transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
          >
            {t("info")}
          </span>
        </span>
      </div>

      <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          {t("label")}
        </label>
        <div className="relative min-w-0 flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id={inputId}
            ref={inputRef}
            type="url"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (inputError) setInputError("");
            }}
            placeholder={t("placeholder")}
            aria-invalid={!!inputError}
            aria-describedby={inputError ? errorId : undefined}
            className={cn(
              "h-12 w-full rounded-xl border bg-background pl-11 pr-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-info focus:ring-2 focus:ring-info/15",
              inputError ? "border-destructive" : "border-input"
            )}
          />
        </div>
        <button
          type="submit"
          disabled={checking || !value.trim()}
          className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-info px-6 text-sm font-semibold text-info-foreground transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 sm:min-w-40"
        >
          {checking && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {checking ? t("checking") : t("submit")}
        </button>
      </form>
      {inputError && (
        <p id={errorId} className="mt-2 text-xs text-destructive">
          {inputError}
        </p>
      )}

      <div aria-live="polite">{result && <ResultBox result={result} />}</div>

      <div className="my-5 border-t border-border" />

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium text-muted-foreground">{t("examples")}:</span>
        {EXAMPLES.map((url) => (
          <button
            key={url}
            type="button"
            onClick={() => pickExample(url)}
            aria-label={t("useExample", { url })}
            className="max-w-full truncate rounded-full border border-border bg-muted px-3 py-1 text-xs font-medium text-foreground/80 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
          >
            {url}
          </button>
        ))}
      </div>
    </div>
  );
}

function ResultBox({ result }: { result: VerifyResult }) {
  const t = useTranslations("VerifyEvent");

  if (result.kind === "ok")
    return (
      <div className="mt-4 rounded-xl border border-success/30 bg-success/10 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-success">
          <BadgeCheck className="size-5 shrink-0" aria-hidden />
          {t("verified")}
        </p>
        <p className="mt-2 text-sm font-semibold text-foreground">{result.title}</p>
        {result.organizer && <p className="text-xs text-muted-foreground">{t("by", { organizer: result.organizer })}</p>}
        <p className="mt-1 break-all text-xs text-muted-foreground">{result.url}</p>
        <Link href={`/concerts/${result.id}`} className="mt-3 inline-block text-sm font-semibold text-info hover:underline">
          {t("open")}
        </Link>
      </div>
    );

  if (result.kind === "error")
    return <p className="mt-4 text-sm text-destructive">{result.offline ? t("offline") : t("failed")}</p>;

  if (result.kind === "not_verified")
    return (
      <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-destructive">
          <ShieldAlert className="size-5 shrink-0" aria-hidden />
          {t("notVerified")}
        </p>
        <p className="mt-1 break-words text-sm text-muted-foreground">{t("notVerifiedBody", { host: result.host })}</p>
      </div>
    );

  return (
    <div className="mt-4 rounded-xl border border-warning/30 bg-warning/10 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-warning">
        <TriangleAlert className="size-5 shrink-0" aria-hidden />
        {result.kind === "not_found" ? t("notFound") : t("notEvent")}
      </p>
      <p className="mt-1 break-words text-sm text-muted-foreground">
        {result.kind === "not_found" ? t("notFoundBody", { host: result.host }) : t("notEventBody", { host: result.host })}
      </p>
    </div>
  );
}
