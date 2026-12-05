"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalendarCheck, Compass, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, Ticket, UserRound, X } from "lucide-react";
import toast from "react-hot-toast";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { LocaleMenu } from "@/components/i18n/locale-switcher";
import { AccountMenu } from "@/components/nav/account-menu";
import { apiGet, clearAuthSession, getAuthToken } from "@/lib/api";
import type { CustomerProfile } from "@/lib/profile";
import { useApiResource } from "@/hooks/use-api-resource";
import { cn } from "@/lib/utils";
import { useAuthToken, useAuthUser } from "@/hooks/use-auth-session";

type NavItem = { href: string; key: string; icon: ComponentType<{ className?: string }> };

// Menu dasbor customer. "Jelajahi Event" keluar ke halaman publik /concerts (navbar publik punya tautan "Dasbor" untuk kembali).
// Tiket Saya = e-tiket lunas (QR gate); Reservasi Saya = semua pemesanan beserta statusnya (/orders).
const NAV_GROUPS: { key: string; items: NavItem[] }[] = [
  {
    key: "menu",
    items: [
      { href: "/concerts", key: "explore", icon: Compass },
      { href: "/tickets", key: "tickets", icon: Ticket },
      { href: "/orders", key: "reservations", icon: CalendarCheck },
    ],
  },
  {
    key: "account",
    items: [
      { href: "/me", key: "profile", icon: UserRound },
      { href: "/settings", key: "settings", icon: Settings },
    ],
  },
];

// Status buka/tutup sidebar desktop disimpan di localStorage; dibaca lewat useSyncExternalStore
// (server & hidrasi pertama = terbuka) supaya tidak ada hydration mismatch.
const COLLAPSE_KEY = "wavy_sidebar_collapsed";
const COLLAPSE_EVENT = "wavy-sidebar-collapse";
const subscribeCollapse = (cb: () => void) => {
  window.addEventListener(COLLAPSE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const readCollapse = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
};
function setCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  } catch {}
  window.dispatchEvent(new Event(COLLAPSE_EVENT));
}

/**
 * Shell dasbor customer: sidebar terang khas Wavy (aksen pink→ungu, hover biru) yang bisa diciutkan di desktop,
 * drawer di HP, dan topbar dengan menu akun yang sama persis dengan navbar landing (AccountMenu).
 */
export function AccountShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Account.shell");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapse, () => false);
  const stored = useAuthUser<{ name?: string; email?: string; avatar_url?: string | null }>();
  // profil terbaru dari GET /me (foto & nama); salinan localStorage dipakai selama request berjalan / kalau gagal.
  // Setelah form Informasi Personal disimpan, setAuthUser memperbarui `stored`, jadi itu yang diutamakan.
  const authed = !!useAuthToken();
  const me = useApiResource(authed ? "shell-me" : null, () => apiGet<CustomerProfile>("/me"));
  const user = {
    name: stored?.name ?? me.data?.name,
    email: stored?.email ?? me.data?.email,
    avatar_url: stored?.avatar_url !== undefined ? stored.avatar_url : me.data?.avatar_url,
  };
  const name = user.name || user.email?.split("@")[0] || t("fallbackName");

  useEffect(() => {
    if (!getAuthToken()) router.replace("/auth/login");
  }, [router]);

  // menu akun: tutup saat klik di luar / Escape (sama dengan navbar landing)
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const current = NAV_GROUPS.flatMap((g) => g.items).find((i) => isActive(i.href));

  function logout() {
    setMenuOpen(false);
    clearAuthSession();
    fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    toast.success(t("loggedOut"));
    router.push("/");
  }

  const avatar = (size: string) =>
    user.avatar_url ? (
      // eslint-disable-next-line @next/next/no-img-element -- foto profil Cloudinary milik pengguna
      <img src={user.avatar_url} alt="" className={cn("shrink-0 rounded-full object-cover ring-2 ring-primary-foreground/60", size)} />
    ) : (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary-glow font-bold text-primary-foreground ring-2 ring-primary-foreground/60",
          size
        )}
      >
        {name.charAt(0).toUpperCase()}
      </span>
    );

  // mini = sidebar desktop yang diciutkan: hanya ikon, label jadi tooltip (title) + aria-label
  const nav = (mini: boolean, onNavigate?: () => void) => (
    <nav aria-label={t("navLabel")} className="space-y-5">
      {NAV_GROUPS.map((g) => (
        <div key={g.key}>
          {mini ? (
            <div className="mx-auto mb-2 h-px w-6 bg-primary-foreground/25" aria-hidden />
          ) : (
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-primary-foreground/60">{t(`group.${g.key}`)}</p>
          )}
          <ul className="space-y-1">
            {g.items.map((item) => {
              const active = isActive(item.href);
              const label = t(`nav.${item.key}`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    aria-label={mini ? label : undefined}
                    title={mini ? label : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl py-2 text-sm font-medium transition-all duration-150",
                      mini ? "justify-center px-0" : "px-3",
                      active
                        ? "bg-primary-foreground font-semibold text-info shadow-lg shadow-foreground/15"
                        : "text-primary-foreground/80 hover:bg-primary-foreground/15 hover:text-primary-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        active ? "bg-gradient-to-br from-primary to-primary-glow text-primary-foreground" : "bg-primary-foreground/10 group-hover:bg-primary-foreground/20"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                    </span>
                    {!mini && <span className="min-w-0 flex-1 truncate">{label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (mini: boolean) => (
    <Link href="/tickets" className={cn("flex items-center gap-2", mini && "justify-center")} aria-label={mini ? "Wavy" : undefined}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-foreground shadow-sm">
        <WavyIcon size={24} />
      </span>
      {!mini && <span className="font-display text-xl font-bold tracking-tight text-primary-foreground">Wavy</span>}
    </Link>
  );

  // bawah sidebar: kartu profil singkat + Keluar
  const footer = (mini: boolean, onNavigate?: () => void) => (
    <div className="space-y-1.5 border-t border-primary-foreground/20 pt-3">
      {!mini && (
        <Link
          href="/me"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 p-2.5 transition-colors hover:bg-primary-foreground/20"
        >
          {avatar("size-9 text-sm")}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-primary-foreground">{name}</span>
            {user.email && <span className="block truncate text-xs text-primary-foreground/70">{user.email}</span>}
          </span>
        </Link>
      )}
      <button
        type="button"
        onClick={logout}
        aria-label={mini ? t("logout") : undefined}
        title={mini ? t("logout") : undefined}
        className={cn(
          "flex w-full items-center gap-3 rounded-xl py-2 text-sm font-medium text-primary-foreground/80 transition-colors hover:bg-primary-foreground/15 hover:text-primary-foreground",
          mini ? "justify-center px-0" : "px-3"
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center">
          <LogOut className="h-4 w-4" />
        </span>
        {!mini && t("logout")}
      </button>
    </div>
  );

  // Sidebar bergradasi biru → ungu khas Wavy (kontras dengan konten putih), cahaya pink lembut di bawah.
  // Scrollbar disembunyikan; isi tetap bisa digulir di layar yang sangat pendek.
  const sidebarSurface = "scrollbar-hide relative isolate overflow-y-auto bg-gradient-to-b from-info via-info to-primary-glow";
  const glow = (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top_left,var(--primary-foreground),transparent_65%)] opacity-20" />
      <div className="absolute inset-x-0 bottom-0 h-72 bg-[radial-gradient(ellipse_at_bottom,var(--primary),transparent_70%)] opacity-40" />
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside
        id="account-sidebar"
        className={cn(
          sidebarSurface,
          "sticky top-0 hidden h-dvh shrink-0 flex-col justify-between py-4 transition-[width] duration-200 ease-out motion-reduce:transition-none md:flex",
          collapsed ? "w-[76px] px-3" : "w-64 px-4"
        )}
      >
        {glow}
        <div className="space-y-6">
          <div className={cn("flex h-10 items-center", collapsed ? "justify-center" : "px-3")}>{brand(collapsed)}</div>
          {nav(collapsed)}
        </div>
        {footer(collapsed)}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-md sm:gap-3 sm:px-6 lg:px-8">
          {/* HP: buka drawer. Desktop: ciutkan / lebarkan sidebar. */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("openMenu")}
            aria-expanded={open}
            aria-controls="account-drawer"
            className="-ml-2 rounded-lg p-2 text-foreground transition-colors hover:bg-info-subtle hover:text-info md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? t("expandSidebar") : t("collapseSidebar")}
            title={collapsed ? t("expandSidebar") : t("collapseSidebar")}
            aria-expanded={!collapsed}
            aria-controls="account-sidebar"
            className="-ml-2 hidden rounded-lg p-2 text-muted-foreground transition-colors hover:bg-info-subtle hover:text-info md:block"
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
          <Link href="/tickets" className="md:hidden" aria-label="Wavy">
            <WavyIcon size={26} />
          </Link>
          {current && (
            <p className="hidden min-w-0 items-center gap-2 truncate text-sm font-semibold text-foreground sm:flex">
              <span className="h-4 w-1 shrink-0 rounded-full bg-gradient-to-b from-primary to-primary-glow" aria-hidden />
              {t(`nav.${current.key}`)}
            </p>
          )}

          <div className="ml-auto flex items-center gap-2">
            <LocaleMenu onOpen={() => setMenuOpen(false)} />
            <div ref={menuRef} className="relative shrink-0">
              <AccountMenu
                open={menuOpen}
                onToggle={() => setMenuOpen(!menuOpen)}
                onClose={() => setMenuOpen(false)}
                onLogout={logout}
                isCustomer
              />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={t("navLabel")} id="account-drawer">
          <button type="button" aria-label={t("closeMenu")} className="absolute inset-0 bg-foreground/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className={cn(sidebarSurface, "absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col justify-between gap-6 p-4 shadow-xl")}>
            {glow}
            <div className="space-y-8">
              <div className="flex items-center justify-between px-3 pt-2">
                {brand(false)}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t("closeMenu")}
                  className="rounded-lg p-2 text-primary-foreground hover:bg-primary-foreground/15"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {nav(false, () => setOpen(false))}
            </div>
            {footer(false, () => setOpen(false))}
          </div>
        </div>
      )}
    </div>
  );
}
