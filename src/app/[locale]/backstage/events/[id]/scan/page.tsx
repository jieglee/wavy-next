"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { seatLabelArgs } from "@/lib/venue/seat-label";
import { AlertTriangle, Camera, CameraOff, CheckCircle2, Keyboard, XCircle } from "lucide-react";
import { ApiError } from "@/lib/api";
import { useWorkspaceEvent } from "@/components/backstage/event-workspace";
import type QrScannerType from "qr-scanner";
import { bsPost } from "@/lib/backstage-session";
import { cn } from "@/lib/utils";
import { formatWib } from "@/lib/backoffice";
import { useAdminError } from "@/hooks/use-admin-error";
import { btn, inputCls, labelCls } from "@/components/admin/admin-ui";

type ScanTicket = {
  id: number;
  code: string;
  order_id: number;
  event_id: number;
  title: string;
  date: string;
  venue: string;
  category_name?: string;
  owner_name?: string | null;
  holder_name?: string | null;
  seat_section?: string | null;
  seat_row?: number | null;
  seat_number?: number | null;
};
// VALID / SUDAH DIPAKAI / TIDAK VALID (sama dengan app staff)
type Result =
  | { ok: true; ticket: ScanTicket; at: Date }
  | { ok: false; kind: "used" | "invalid"; message: string; scannedAt?: string; at: Date };
type Mode = "camera" | "code";
type CameraState = "idle" | "starting" | "on" | "denied" | "unavailable" | "in-use" | "insecure" | "engine" | "error";

/**
 * Kelompokkan error kamera supaya pesannya bisa ditindaklanjuti. getUserMedia melempar DOMException
 * (name), qr-scanner melempar string ("Camera not found.") — keduanya ditangani.
 */
function classifyCameraError(err: unknown): CameraState {
  const name = err instanceof DOMException || err instanceof Error ? err.name : "";
  const text = String(err instanceof Error ? err.message : err);
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError" || /camera not found/i.test(text)) return "unavailable";
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "in-use";
  return "error";
}

const errorDetail = (err: unknown) =>
  err instanceof DOMException || err instanceof Error ? [err.name, err.message].filter(Boolean).join(": ") : String(err);

/**
 * Validasi > Scan QR web (DESIGN §4 Axial): tab Kamera / Input kode, hasil besar di bawahnya.
 * Hanya tiket event ruang kerja ini yang diterima (tiket event lain -> WRONG_EVENT).
 */
export default function EventScanPage() {
  const t = useTranslations("Studio.scan");
  const locale = useLocale();
  const adminError = useAdminError();
  const { event } = useWorkspaceEvent();
  const [mode, setMode] = useState<Mode>("camera");
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<QrScannerType | null>(null);
  const busyRef = useRef(false);
  const lastCodeRef = useRef<{ code: string; at: number } | null>(null);
  const [camera, setCamera] = useState<CameraState>("idle");
  const [cameraDetail, setCameraDetail] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<Result[]>([]);
  const [manual, setManual] = useState("");
  const [checking, setChecking] = useState(false);

  const validate = useCallback(
    async (raw: string, kind: "qr" | "code" = "qr") => {
      const qr = raw.trim();
      if (!qr || busyRef.current) return;
      // kamera membaca QR yang sama berkali-kali per detik: abaikan ulangan < 3 detik
      const now = Date.now();
      if (lastCodeRef.current && lastCodeRef.current.code === qr && now - lastCodeRef.current.at < 3000) return;
      lastCodeRef.current = { code: qr, at: now };
      busyRef.current = true;
      setChecking(true);
      let r: Result;
      try {
        const body = kind === "code" ? { code: qr.toUpperCase(), event_id: event.id } : { qr_code: qr, event_id: event.id };
        const res = await bsPost<{ message: string; ticket: ScanTicket }>("/backstage/scan/validate", body);
        r = { ok: true, ticket: res.ticket, at: new Date() };
        navigator.vibrate?.(80);
      } catch (err) {
        const used = err instanceof ApiError && err.code === "ALREADY_SCANNED";
        r = {
          ok: false,
          kind: used ? "used" : "invalid",
          message: adminError(err),
          scannedAt: used && typeof err.details.scanned_at === "string" ? err.details.scanned_at : undefined,
          at: new Date(),
        };
        navigator.vibrate?.(used ? [120, 60, 120] : [60, 60, 60]);
      }
      setResult(r);
      setHistory((h) => [r, ...h].slice(0, 10));
      setChecking(false);
      busyRef.current = false;
    },
    [adminError, event.id]
  );

  async function startCamera() {
    if (!videoRef.current) return;
    setCamera("starting");
    setCameraDetail("");
    // getUserMedia hanya ada di secure context (HTTPS / http://localhost); di http://192.168.x.x undefined
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCamera("insecure");
      return;
    }
    // izin yang sudah diblokir tidak memunculkan prompt lagi: langsung beri langkah membukanya
    try {
      const perm = await navigator.permissions?.query({ name: "camera" as PermissionName });
      if (perm?.state === "denied") {
        setCamera("denied");
        return;
      }
    } catch {
      // browser yang tidak mengenal izin "camera" (mis. Firefox lama): lanjut, getUserMedia yang menentukan
    }

    let QrScanner: typeof QrScannerType;
    try {
      QrScanner = (await import("qr-scanner")).default;
      // muat worker decoder sekarang (chunk terpisah lewat bundler) supaya kegagalannya terlihat jelas,
      // bukan kamera menyala tapi tidak pernah membaca QR
      const engine = await QrScanner.createQrEngine();
      if (engine instanceof Worker) engine.terminate();
    } catch (err) {
      console.warn("[scan] qr-scanner gagal dimuat", err);
      setCameraDetail(errorDetail(err));
      setCamera("engine");
      return;
    }

    // qr-scanner menelan error asli getUserMedia dan selalu melempar "Camera not found." (izin ditolak,
    // kamera dipakai aplikasi lain, dst.). Minta stream sendiri dulu supaya DOMException-nya terbaca,
    // sekaligus memunculkan prompt izin; stream dilepas lagi dan qr-scanner membukanya sendiri.
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      probe.getTracks().forEach((track) => track.stop());
    } catch (err) {
      console.warn("[scan] kamera gagal dibuka", err);
      setCameraDetail(errorDetail(err));
      setCamera(classifyCameraError(err));
      return;
    }

    try {
      scannerRef.current?.destroy();
      const scanner = new QrScanner(videoRef.current, (res) => void validate(res.data), {
        preferredCamera: "environment",
        highlightScanRegion: true,
        highlightCodeOutline: true,
        returnDetailedScanResult: true,
      });
      scannerRef.current = scanner;
      await scanner.start();
      setCamera("on");
    } catch (err) {
      console.warn("[scan] kamera gagal dibuka", err);
      scannerRef.current?.destroy();
      scannerRef.current = null;
      setCameraDetail(errorDetail(err));
      setCamera(classifyCameraError(err));
    }
  }

  function stopCamera() {
    scannerRef.current?.stop();
    setCamera("idle");
  }

  useEffect(() => () => scannerRef.current?.destroy(), []);

  async function onManual(e: React.FormEvent) {
    e.preventDefault();
    lastCodeRef.current = null;
    await validate(manual, "code");
    setManual("");
  }

  return (
    <>
      <div className="mb-4">
        <h2 className="font-display text-lg font-bold tracking-tight text-foreground">{t("title")}</h2>
        <p className="text-sm text-muted-foreground">{t("subtitleEvent")}</p>
      </div>

      <div className="mx-auto flex max-w-md flex-col items-stretch gap-4">
        <div role="tablist" aria-label={t("modeLabel")} className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-1">
          {(["camera", "code"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                if (m === "code") stopCamera();
              }}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold",
                mode === m ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {m === "camera" ? <Camera className="h-4 w-4" /> : <Keyboard className="h-4 w-4" />}
              {t(m === "camera" ? "modeCamera" : "modeCode")}
            </button>
          ))}
        </div>
        <div className={cn("relative aspect-square w-full overflow-hidden rounded-2xl border border-border bg-stage", mode !== "camera" && "hidden")}>
          <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          {camera !== "on" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-stage p-6 text-center">
              <CameraOff className="h-10 w-10 text-primary-foreground/60" />
              <CameraMessage state={camera} detail={cameraDetail} />
              <button type="button" onClick={startCamera} disabled={camera === "starting"} className={btn.primary}>
                <Camera className="h-4 w-4" />
                {camera === "starting" ? t("starting") : camera === "idle" ? t("startCamera") : t("retry")}
              </button>
            </div>
          )}
        </div>
        {camera === "on" && mode === "camera" && (
          <button type="button" onClick={stopCamera} className={btn.outline}>
            <CameraOff className="h-4 w-4" />
            {t("stopCamera")}
          </button>
        )}

        <div aria-live="assertive" className="min-h-32">
          {checking ? (
            <div className="flex h-32 items-center justify-center rounded-2xl border border-border bg-background text-sm text-muted-foreground" role="status">
              {t("checking")}
            </div>
          ) : result ? (
            <ResultCard result={result} locale={locale} />
          ) : (
            <div className="flex h-32 items-center justify-center rounded-2xl border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
              {t("waiting")}
            </div>
          )}
        </div>

        <form onSubmit={onManual} className={cn("rounded-2xl border border-border bg-background p-4", mode !== "code" && "hidden")}>
          <label htmlFor="scan-manual" className={labelCls}>
            <Keyboard className="mr-1 inline h-3.5 w-3.5" />
            {t("manualLabel")}
          </label>
          <div className="flex gap-2">
            <input id="scan-manual" className={`${inputCls} font-mono`} value={manual} onChange={(e) => setManual(e.target.value)} placeholder={t("codePlaceholder")} autoComplete="off" autoCapitalize="characters" maxLength={32} />
            <button type="submit" disabled={!manual.trim() || checking} className={btn.dark}>
              {t("check")}
            </button>
          </div>
        </form>

        {history.length > 1 && (
          <section>
            <h2 className={labelCls}>{t("history")}</h2>
            <ul className="divide-y divide-border rounded-xl border border-border bg-background">
              {history.slice(1).map((h, i) => (
                <li key={i} className="flex items-center gap-2 px-3 py-2 text-xs">
                  {h.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <XCircle className="h-4 w-4 shrink-0 text-destructive" />}
                  <span className="min-w-0 flex-1 truncate text-foreground">{h.ok ? `${h.ticket.code} · ${h.ticket.owner_name ?? ""}` : h.message}</span>
                  <span className="font-mono text-muted-foreground">{h.at.toLocaleTimeString(locale === "en" ? "en-GB" : "id-ID")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function ResultCard({ result, locale }: { result: Result; locale: string }) {
  const t = useTranslations("Studio.scan");
  const tvSeat = useTranslations("Venue.seat");
  if (!result.ok && result.kind === "used")
    return (
      <div role="alert" className="flex flex-col items-center gap-2 rounded-2xl border border-warning/30 bg-warning/10 p-6 text-center">
        <AlertTriangle className="h-12 w-12 text-warning" />
        <p className="font-display text-2xl font-bold tracking-tight text-warning">{t("used")}</p>
        {result.scannedAt && <p className="font-mono text-xs text-foreground">{t("usedAt", { at: formatWib(result.scannedAt, locale) })}</p>}
      </div>
    );
  if (!result.ok)
    return (
      <div role="alert" className="flex flex-col items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 p-6 text-center">
        <XCircle className="h-12 w-12 text-destructive" />
        <p className="font-display text-2xl font-bold tracking-tight text-destructive">{t("invalid")}</p>
        <p className="text-sm text-foreground">{result.message}</p>
      </div>
    );
  const tk = result.ticket;
  const tv = tvSeat;
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-success/30 bg-success/10 p-6 text-center">
      <CheckCircle2 className="h-12 w-12 text-success" />
      <p className="font-display text-2xl font-bold tracking-tight text-success">{t("valid")}</p>
      {(tk.holder_name || tk.owner_name) && <p className="text-lg font-semibold text-foreground">{tk.holder_name || tk.owner_name}</p>}
      {seatLabelArgs(tk) && (
        <p className="rounded-lg bg-background px-3 py-1.5 font-mono text-base font-bold text-foreground">{tv("label", seatLabelArgs(tk)!)}</p>
      )}
      <p className="font-mono text-xs text-muted-foreground">
        {[tk.category_name, tk.code, `${t("order")} #${tk.order_id}`].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

function CameraMessage({ state, detail }: { state: CameraState; detail: string }) {
  const t = useTranslations("Studio.scan");
  const problem = state !== "idle" && state !== "starting" && state !== "on";
  const text =
    state === "denied"
      ? t("cameraDenied")
      : state === "unavailable"
        ? t("cameraUnavailable")
        : state === "in-use"
          ? t("cameraInUse")
          : state === "insecure"
            ? t("cameraInsecure")
            : state === "engine"
              ? t("cameraEngine")
              : state === "error"
                ? t("cameraError", { detail: detail || "?" })
                : t("cameraOff");
  return (
    <div role={problem ? "alert" : undefined} className="space-y-1.5">
      <p className={cn("text-sm", problem ? "font-semibold text-primary-foreground" : "text-primary-foreground/70")}>{text}</p>
      {state === "denied" && <p className="text-xs text-primary-foreground/70">{t("cameraDeniedHelp")}</p>}
      {/* detail teknis untuk dilaporkan (nama error browser), tidak untuk kasus yang sudah jelas */}
      {detail && state !== "error" && <p className="font-mono text-[10px] text-primary-foreground/60">{detail}</p>}
    </div>
  );
}
