"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImageUp, Link2, Loader2, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ACCEPT_IMAGES, UploadError, uploadImage, type UploadKind } from "@/lib/upload";
import { useAdminError } from "@/hooks/use-admin-error";
import { EventArtwork } from "@/components/concerts/event-poster";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";

type Orientation = "portrait" | "landscape" | "square";
const orientationOf = (w: number, h: number): Orientation => (w / h > 1.1 ? "landscape" : w / h < 0.9 ? "portrait" : "square");

/** Ukuran asli gambar dari URL; state per URL supaya tidak perlu setState sinkron di effect. */
export function useImageInfo(url: string) {
  const [info, setInfo] = useState<{ url: string; width: number; height: number } | { url: string; error: true } | null>(null);
  useEffect(() => {
    if (!/^https?:\/\//i.test(url)) return;
    const probe = new Image();
    probe.onload = () => setInfo({ url, width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => setInfo({ url, error: true });
    probe.src = url;
    return () => {
      probe.onload = probe.onerror = null;
    };
  }, [url]);
  if (!url) return { state: "empty" as const };
  if (!info || info.url !== url) return { state: "loading" as const };
  if ("error" in info) return { state: "error" as const };
  return { state: "ok" as const, width: info.width, height: info.height, orientation: orientationOf(info.width, info.height) };
}

/** Pesan error upload (UploadError / ApiError) dalam bahasa UI. */
export function useUploadError() {
  const t = useTranslations("Backstage.image");
  const backstageError = useAdminError();
  return (err: unknown) =>
    err instanceof UploadError
      ? err.reason === "too_large"
        ? t("tooLarge")
        : err.reason === "type"
          ? t("wrongType")
          : t("uploadFailed", { detail: err.message })
      : err instanceof ApiError && err.code === "UPLOAD_NOT_CONFIGURED"
        ? t("notConfigured")
        : backstageError(err);
}

/**
 * Gambar event/artis: unggah ke Cloudinary (folder wavy/events atau wavy/artists) atau tempel URL (cadangan).
 * Menampilkan petunjuk ukuran, ukuran terdeteksi, dan peringatan bila orientasi tidak sesuai.
 */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  kind,
  expect,
  fitPreview = false,
}: {
  label: string;
  /** petunjuk ukuran, mis. "1920×1080 (16:9)" */
  hint: string;
  value: string;
  onChange: (url: string) => void;
  kind: UploadKind;
  expect: "portrait" | "landscape" | "square";
  /** preview mengikuti ukuran/rasio asli foto, bukan kotak tetap yang memotong */
  fitPreview?: boolean;
}) {
  const t = useTranslations("Backstage.image");
  const uploadError = useUploadError();
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"upload" | "url">("upload");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = value.trim();
  const info = useImageInfo(url);
  const mismatch = info.state === "ok" && expect !== "square" && info.orientation !== "square" && info.orientation !== expect;
  const ratio = expect === "portrait" ? 4 / 5 : expect === "landscape" ? 16 / 9 : 1;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const res = await uploadImage(file, kind);
      onChange(res.url);
    } catch (err) {
      setError(uploadError(err));
      // upload belum dikonfigurasi -> langsung tawarkan input URL
      if (err instanceof ApiError && err.code === "UPLOAD_NOT_CONFIGURED") setMode("url");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className={cn(labelCls, "mb-0")}>{label}</span>
        <div role="group" aria-label={t("modeLabel")} className="inline-flex rounded-md border border-border p-0.5">
          {(["upload", "url"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold",
                mode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {m === "upload" ? <ImageUp className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}
              {t(m === "upload" ? "modeUpload" : "modeUrl")}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "relative shrink-0 overflow-hidden rounded-md border border-border bg-stage",
            fitPreview && info.state === "ok"
              ? "h-32"
              : expect === "portrait" ? "h-24 w-20" : expect === "landscape" ? "h-20 w-36" : "h-20 w-20"
          )}
          // fitPreview: lebar kotak mengikuti rasio asli foto (tinggi tetap 128px), jadi foto tampil utuh tanpa terpotong
          style={fitPreview && info.state === "ok" ? { width: Math.min(240, Math.max(56, Math.round((128 * info.width) / info.height))) } : undefined}
          aria-hidden
        >
          {info.state === "ok" &&
            (fitPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- URL bebas (Cloudinary/tempel), preview saja
              <img src={url} alt="" className="h-full w-full object-contain" />
            ) : (
              <EventArtwork poster={url} title={label} alt="" size="sm" ratio={ratio} />
            ))}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-foreground/40">
              <Loader2 className="h-5 w-5 animate-spin text-primary-foreground" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          {mode === "upload" ? (
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileRef}
                id={`${id}-file`}
                type="file"
                accept={ACCEPT_IMAGES}
                className="sr-only"
                onChange={(e) => onFile(e.target.files?.[0])}
              />
              <label htmlFor={`${id}-file`} className={cn(btn.outline, "cursor-pointer py-1.5", busy && "pointer-events-none opacity-50")}>
                <ImageUp className="h-4 w-4" />
                {busy ? t("uploading") : url ? t("replace") : t("choose")}
              </label>
              {url && (
                <button type="button" className={cn(btn.ghost, "hover:text-destructive")} onClick={() => onChange("")}>
                  <X className="h-3.5 w-3.5" />
                  {t("remove")}
                </button>
              )}
            </div>
          ) : (
            <input
              id={`${id}-url`}
              type="url"
              inputMode="url"
              aria-label={t("urlLabel", { label })}
              className={inputCls}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="https://"
            />
          )}
          <p className="text-xs text-muted-foreground">{hint}</p>
          {url && (
            <p
              role={info.state === "error" ? "alert" : undefined}
              className={cn("font-mono text-[11px]", info.state === "error" ? "text-destructive" : "text-muted-foreground")}
            >
              {info.state === "loading"
                ? t("probing")
                : info.state === "error"
                  ? t("probeFailed")
                  : info.state === "ok"
                    ? t("size", { width: info.width, height: info.height, orientation: t(`orientation.${info.orientation}`) })
                    : null}
            </p>
          )}
          {mismatch && <p className="rounded-md bg-warning/10 px-2 py-1 text-xs text-warning">{t(`mismatch.${expect}`)}</p>}
          {error && (
            <p role="alert" className="rounded-md bg-destructive/10 px-2 py-1 text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
