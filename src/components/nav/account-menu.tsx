"use client";

import { useId, useState, type ComponentType } from "react";
import { ChevronDown, ChevronRight, CircleHelp, ClipboardList, LogOut, Settings, ShieldCheck, Ticket } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { apiGet } from "@/lib/api";
import { useApiResource } from "@/hooks/use-api-resource";
import { useAuthUser } from "@/hooks/use-auth-session";
import type { CustomerProfile } from "@/lib/profile";
import { cn } from "@/lib/utils";

type StoredUser = { name?: string; email?: string; avatar_url?: string | null };

function Avatar({ name, url, className }: { name: string; url?: string | null; className?: string }) {
  // foto gagal dimuat: tampilkan inisial, bukan ikon gambar rusak
  const [failed, setFailed] = useState<string | null>(null);
  return url && failed !== url ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto profil pengguna (Cloudinary, atau foto Google dari login Google; tanpa referrer supaya Google tidak menolak)
    <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(url)} className={cn("shrink-0 rounded-full object-cover", className)} />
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
    { href: "/verify-event", icon: ShieldCheck, label: t("verify") },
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
          </nav>

          <div className="my-2 border-t border-border" />

          <button type="button" onClick={onLogout} className={cn(row, "text-destructive hover:bg-destructive/5")}>
            <LogOut className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">{t("logout")}</span>
            <ChevronRight className="size-4 shrink-0 text-destructive/60" aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}
