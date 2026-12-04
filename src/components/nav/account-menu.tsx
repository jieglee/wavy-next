"use client";

import { useEffect, useId, useRef, useState, type ComponentType, type FormEvent } from "react";
import {
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Loader2,
  LogOut,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { ApiError, apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuthUser } from "@/hooks/use-auth-session";
import type { CustomerProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";

type StoredUser = { name?: string; email?: string; avatar_url?: string | null };

function Avatar({ name, url, className }: { name: string; url?: string | null; className?: string }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL Cloudinary dinamis milik pengguna
    <img src={url} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />
  ) : (
    <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground", className)}>
      {name.charAt(0).toUpperCase() || "U"}
    </span>
  );
}

/**
 * Menu Akun di navbar ala LOKET: profil (foto, nama, Lihat Profil) di atas, lalu Tiket Saya,
 * Reservasi Saya (badge BARU), Pengaturan, Pusat Bantuan, Verifikasi Halaman Event, dan Keluar.
 * Nama & foto dari sesi login (localStorage) dan GET /me untuk pelanggan.
 * Status buka/tutup dipegang navbar (klik di luar & Escape ditangani di sana).
 */
export function AccountMenu({
  open,
  onToggle,
  onClose,
  onLogout,
  isCustomer,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onLogout: () => void;
  isCustomer: boolean;
}) {
  const t = useTranslations("Navbar.account");
  const pathname = usePathname();
  const stored = useAuthUser<StoredUser>();
  const me = useApiResource(isCustomer ? "navbar-me" : null, () => apiGet<CustomerProfile>("/me"));
  const [verifyOpen, setVerifyOpen] = useState(false);
  const panelId = useId();

  // setelah form profil disimpan, setAuthUser memperbarui `stored`, jadi itu yang diutamakan
  const name = stored?.name || me.data?.name || stored?.email?.split("@")[0] || me.data?.email?.split("@")[0] || t("fallbackName");
  const avatarUrl = stored?.avatar_url !== undefined ? stored.avatar_url : me.data?.avatar_url;

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const items: { href: string; icon: ComponentType<{ className?: string }>; label: string; badge?: string }[] = [
    { href: "/tickets", icon: Ticket, label: t("tickets") },
    { href: "/orders", icon: ClipboardList, label: t("orders"), badge: t("new") },
    { href: "/settings", icon: Settings, label: t("settings") },
    { href: "/how-to-buy", icon: CircleHelp, label: t("help") },
  ];
  const row =
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-info-subtle";

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={t("menu")}
        className={cn(
          "flex h-9 items-center gap-2 rounded-lg border bg-surface pl-1 pr-2.5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40",
          open ? "border-info/40" : "border-border"
        )}
      >
        <Avatar name={name} url={avatarUrl} className="size-7 text-xs" />
        <span className="hidden max-w-[110px] truncate md:inline">{name}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-border bg-background p-2 shadow-xl"
        >
          <Link
            href="/me"
            onClick={onClose}
            className={cn(
              "flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-info-subtle",
              isActive("/me") && "bg-info-subtle"
            )}
          >
            <Avatar name={name} url={avatarUrl} className="size-12 text-lg" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-foreground">{name}</span>
              <span className="text-xs font-semibold text-info">{t("viewProfile")}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </Link>

          <div className="my-2 border-t border-border" />

          <nav aria-label={t("menu")} className="space-y-0.5">
            {items.map(({ href, icon: Icon, label, badge }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  className={cn(row, active ? "bg-info-subtle font-semibold text-info" : "text-foreground")}
                >
                  <Icon className={cn("size-5 shrink-0", active ? "text-info" : "text-muted-foreground")} />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {badge && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground">
                      {badge}
                    </span>
                  )}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                onClose();
                setVerifyOpen(true);
              }}
              className={cn(row, "text-foreground")}
            >
              <ShieldCheck className="size-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">{t("verify")}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </nav>

          <div className="my-2 border-t border-border" />

          <button type="button" onClick={onLogout} className={cn(row, "text-destructive hover:bg-destructive/5")}>
            <LogOut className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">{t("logout")}</span>
            <ChevronRight className="size-4 shrink-0 text-destructive/60" aria-hidden />
          </button>
        </div>
      )}

      {/* portal ke body: header memakai backdrop-blur, yang membuat elemen fixed di dalamnya terkurung di area header */}
      {verifyOpen && createPortal(<VerifyEventDialog onClose={() => setVerifyOpen(false)} />, document.body)}
    </>
  );
}

type VerifyResult =
  | { kind: "ok"; id: number; title: string; organizer: string }
  | { kind: "not_found" }
  | { kind: "error"; message: string };

/** ID event dari tautan halaman event Wavy (…/concerts/123) atau angka saja; tautan domain lain → null */
function parseEventId(input: string): number | null | "foreign" {
  const v = input.trim();
  if (/^\d+$/.test(v)) return Number(v);
  // harus tampak seperti tautan (punya domain atau path), bukan teks biasa
  if (!/[./]/.test(v) || /\s/.test(v)) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  if (url.host !== window.location.host) return "foreign";
  const m = url.pathname.match(/\/concerts\/(\d+)(?:\/|$)/);
  return m ? Number(m[1]) : null;
}

/**
 * Verifikasi Halaman Event: pengguna menempelkan tautan / ID event, lalu dicek ke GET /concerts/:id.
 * Hanya event yang dipublikasikan EO aktif yang ditemukan backend, jadi hasil "ditemukan" = halaman resmi Wavy.
 */
function VerifyEventDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Navbar.verify");
  const [value, setValue] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [inputError, setInputError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setResult(null);
    const id = parseEventId(value);
    if (id === "foreign") {
      setInputError("");
      setResult({ kind: "not_found" });
      return;
    }
    if (id === null) {
      setInputError(t("invalid"));
      return;
    }
    setInputError("");
    setChecking(true);
    try {
      const ev = await apiGet<{ id: number; title: string; organizer?: { name: string } }>(`/concerts/${id}`);
      setResult({ kind: "ok", id: ev.id, title: ev.title, organizer: ev.organizer?.name ?? "" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) setResult({ kind: "not_found" });
      else setResult({ kind: "error", message: err instanceof ApiError && err.status === 0 ? t("offline") : t("failed") });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/40 p-3 backdrop-blur-[2px] sm:items-center">
      <button type="button" aria-label={t("close")} onClick={onClose} className="absolute inset-0 cursor-default" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-background p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-info-subtle text-info">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <h2 id={titleId} className="text-lg font-bold text-foreground">
              {t("title")}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t("close")} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{t("body")}</p>

        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-foreground">{t("label")}</span>
            <input
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={t("placeholder")}
              aria-invalid={!!inputError}
              className={cn(
                "h-11 w-full rounded-xl border bg-background px-3.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-info",
                inputError ? "border-destructive" : "border-border"
              )}
            />
            {inputError && <span className="mt-1 block text-xs text-destructive">{inputError}</span>}
          </label>
          <button
            type="submit"
            disabled={checking || !value.trim()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground transition-[filter] hover:brightness-110 disabled:opacity-60"
          >
            {checking && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {checking ? t("checking") : t("submit")}
          </button>
        </form>

        <div aria-live="polite">
          {result?.kind === "ok" && (
            <div className="mt-4 rounded-xl border border-success/30 bg-success/10 p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-success">
                <BadgeCheck className="size-5" aria-hidden />
                {t("verified")}
              </p>
              <p className="mt-2 text-sm font-semibold text-foreground">{result.title}</p>
              {result.organizer && <p className="text-xs text-muted-foreground">{t("by", { organizer: result.organizer })}</p>}
              <Link href={`/concerts/${result.id}`} onClick={onClose} className="mt-3 inline-block text-sm font-semibold text-info hover:underline">
                {t("open")}
              </Link>
            </div>
          )}
          {result?.kind === "not_found" && (
            <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-destructive">
                <ShieldAlert className="size-5" aria-hidden />
                {t("notVerified")}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{t("notVerifiedBody")}</p>
            </div>
          )}
          {result?.kind === "error" && <p className="mt-4 text-sm text-destructive">{result.message}</p>}
        </div>
      </div>
    </div>
  );
}
