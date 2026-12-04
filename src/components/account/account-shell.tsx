"use client";

import { createContext, useContext, useEffect, useState, type ComponentType, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Bell, Compass, LayoutDashboard, LogOut, Menu, ReceiptText, Search, Ticket, UserRound, X } from "lucide-react";
import toast from "react-hot-toast";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { apiGet, clearAuthSession, getAuthToken } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useApiResource, type ApiResource } from "@/hooks/use-api-resource";
import { useAuthToken, useAuthUser } from "@/hooks/use-auth-session";
import type { NotificationItem } from "@/types/type";

type NavItem = { href: string; key: string; icon: ComponentType<{ className?: string }> };

// Menu dasbor customer. "Jelajahi Event" keluar ke halaman publik /concerts (navbar publik punya tautan "Dasbor" untuk kembali).
const NAV_GROUPS: { key: string; items: NavItem[] }[] = [
  {
    key: "menu",
    items: [
      { href: "/home", key: "home", icon: LayoutDashboard },
      { href: "/concerts", key: "explore", icon: Compass },
      { href: "/tickets", key: "tickets", icon: Ticket },
      { href: "/orders", key: "orders", icon: ReceiptText },
    ],
  },
  {
    key: "account",
    items: [
      { href: "/notifications", key: "notifications", icon: Bell },
      { href: "/me", key: "profile", icon: UserRound },
    ],
  },
];

// Notifikasi dibagi lewat context supaya badge di sidebar/topbar ikut berkurang saat halaman notifikasi menandai dibaca.
const NotificationsContext = createContext<ApiResource<NotificationItem[]> | null>(null);

export function useAccountNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useAccountNotifications dipakai di luar AccountShell");
  return ctx;
}

/** Shell dasbor customer: sidebar navy (warna Wavy) di desktop, topbar + drawer menu di HP. */
export function AccountShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Account.shell");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const authed = !!useAuthToken();
  const user = useAuthUser<{ name?: string; email?: string }>();
  const notifications = useApiResource(authed ? "notifications" : null, () => apiGet<NotificationItem[]>("/notifications"));
  const unread = notifications.data?.filter((n) => !n.read).length ?? 0;
  const name = user?.name || user?.email?.split("@")[0] || t("fallbackName");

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

  function search(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/concerts?q=${encodeURIComponent(q)}` : "/concerts");
  }

  const nav = (onNavigate?: () => void) => (
    <nav aria-label={t("navLabel")} className="space-y-6">
      {NAV_GROUPS.map((g) => (
        <div key={g.key}>
          <p className="mb-2 px-3 font-mono text-[10px] font-medium uppercase tracking-widest text-background/50">{t(`group.${g.key}`)}</p>
          <ul className="space-y-1">
            {g.items.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                      active ? "bg-primary text-primary-foreground" : "text-background/70 hover:bg-background/10 hover:text-background"
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{t(`nav.${item.key}`)}</span>
                    {item.key === "notifications" && unread > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold",
                          active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"
                        )}
                      >
                        {unread}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (
    <Link href="/home" className="flex items-center gap-2">
      <WavyIcon size={28} />
      <span className="font-display text-xl font-bold tracking-tight text-background">Wavy</span>
    </Link>
  );

  const footer = (
    <div className="space-y-2 border-t border-background/10 pt-4">
      <div className="flex items-center justify-between gap-2 px-3">
        <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-background/50">{t("language")}</span>
        <LocaleToggle />
      </div>
      <button
        type="button"
        onClick={logout}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-background/70 transition-colors hover:bg-destructive/20 hover:text-background"
      >
        <LogOut className="h-4 w-4" />
        {t("logout")}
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
    <NotificationsContext.Provider value={notifications}>
      <div className="flex min-h-dvh bg-surface">
        <aside className={cn(sidebarSurface, "sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between overflow-y-auto p-4 md:flex")}>
          {spotlight}
          <div className="space-y-8">
            <div className="px-3 pt-2">{brand}</div>
            {nav()}
          </div>
          {footer}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur sm:px-6 lg:px-8">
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
            <Link href="/home" className="md:hidden" aria-label="Wavy">
              <WavyIcon size={26} />
            </Link>

            <form onSubmit={search} role="search" className="min-w-0 flex-1 sm:max-w-md">
              <label className="flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm focus-within:border-primary">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="sr-only">{t("search")}</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
                />
              </label>
            </form>

            <div className="ml-auto flex items-center gap-1 sm:gap-3">
              <Link
                href="/notifications"
                aria-label={unread > 0 ? t("notificationsUnread", { count: unread }) : t("nav.notifications")}
                className="relative rounded-lg p-2 text-foreground hover:bg-muted"
              >
                <Bell className="h-5 w-5" />
                {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" aria-hidden />}
              </Link>
              <Link href="/me" className="flex items-center gap-2 rounded-lg p-1 hover:bg-muted sm:pr-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">
                  {name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden max-w-40 truncate text-sm font-semibold text-foreground sm:block">{name}</span>
              </Link>
            </div>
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
                  {brand}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t("closeMenu")}
                    className="rounded-lg p-2 text-background hover:bg-background/10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {nav(() => setOpen(false))}
              </div>
              {footer}
            </div>
          </div>
        )}
      </div>
    </NotificationsContext.Provider>
  );
}
