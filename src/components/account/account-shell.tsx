"use client";

import { useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalendarCheck, Compass, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, Ticket, UserRound, X } from "lucide-react";
import toast from "react-hot-toast";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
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

/** Shell dasbor customer: sidebar navy (warna Wavy) yang bisa diciutkan di desktop, topbar + drawer menu di HP. */
export function AccountShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Account.shell");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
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

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  function logout() {
    clearAuthSession();
    fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    toast.success(t("loggedOut"));
    router.push("/");
  }

  // mini = sidebar desktop yang diciutkan: hanya ikon, label jadi tooltip (title) + aria-label
  const nav = (mini: boolean, onNavigate?: () => void) => (
    <nav aria-label={t("navLabel")} className="space-y-6">
      {NAV_GROUPS.map((g) => (
        <div key={g.key}>
          {mini ? (
            <div className="mx-auto mb-2 h-px w-6 bg-background/20" aria-hidden />
          ) : (
            <p className="mb-2 px-3 font-mono text-[10px] font-medium uppercase tracking-widest text-background/50">{t(`group.${g.key}`)}</p>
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
                      "flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition-colors duration-150",
                      mini ? "justify-center px-0" : "px-3",
                      active ? "bg-primary text-primary-foreground" : "text-background/70 hover:bg-background/10 hover:text-background"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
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
      <WavyIcon size={28} />
      {!mini && <span className="font-display text-xl font-bold tracking-tight text-background">Wavy</span>}
    </Link>
  );

  const logoutButton = (mini: boolean) => (
    <div className="border-t border-background/10 pt-4">
      <button
        type="button"
        onClick={logout}
        aria-label={mini ? t("logout") : undefined}
        title={mini ? t("logout") : undefined}
        className={cn(
          "flex w-full items-center gap-3 rounded-lg py-2.5 text-sm font-medium text-background/70 transition-colors hover:bg-destructive/20 hover:text-background",
          mini ? "justify-center px-0" : "px-3"
        )}
      >
        <LogOut className="h-4 w-4 shrink-0" />
        {!mini && t("logout")}
      </button>
    </div>
  );

  // Sidebar navy = --foreground; sorot lampu tipis --primary-glow di atas (konsep "Concert Spotlight").
  const sidebarSurface = "relative isolate overflow-hidden bg-foreground";
  const spotlight = (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_at_top,var(--primary-glow),transparent_70%)] opacity-40"
    />
  );

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside
        id="account-sidebar"
        className={cn(
          sidebarSurface,
          "sticky top-0 hidden h-dvh shrink-0 flex-col justify-between overflow-y-auto py-4 transition-[width] duration-200 ease-out motion-reduce:transition-none md:flex",
          collapsed ? "w-[72px] px-3" : "w-64 px-4"
        )}
      >
        {spotlight}
        <div className="space-y-8">
          <div className={cn("pt-2", !collapsed && "px-3")}>{brand(collapsed)}</div>
          {nav(collapsed)}
        </div>
        {logoutButton(collapsed)}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          {/* HP: buka drawer. Desktop: ciutkan / lebarkan sidebar. */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("openMenu")}
            aria-expanded={open}
            aria-controls="account-drawer"
            className="-ml-2 rounded-lg p-2 text-foreground hover:bg-muted md:hidden"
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
            className="-ml-2 hidden rounded-lg p-2 text-foreground hover:bg-muted md:block"
          >
            {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
          </button>
          <Link href="/tickets" className="md:hidden" aria-label="Wavy">
            <WavyIcon size={26} />
          </Link>

          <Link href="/me" className="ml-auto flex items-center gap-2 rounded-lg p-1 hover:bg-muted sm:pr-3">
            {user.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- foto profil Cloudinary milik pengguna
              <img src={user.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
                {name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="hidden max-w-40 truncate text-sm font-semibold text-foreground sm:block">{name}</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8 lg:px-8">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={t("navLabel")} id="account-drawer">
          <button type="button" aria-label={t("closeMenu")} className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} />
          <div className={cn(sidebarSurface, "absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col justify-between gap-6 overflow-y-auto p-4 shadow-xl")}>
            {spotlight}
            <div className="space-y-8">
              <div className="flex items-center justify-between px-3 pt-2">
                {brand(false)}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t("closeMenu")}
                  className="rounded-lg p-2 text-background hover:bg-background/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {nav(false, () => setOpen(false))}
            </div>
            {logoutButton(false)}
          </div>
        </div>
      )}
    </div>
  );
}
