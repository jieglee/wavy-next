"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ChevronRight, Compass, House, LogOut, Receipt, Ticket } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { clearAuthSession, getAuthToken } from "@/lib/api";
import { useResolvedDark, useSidebarCollapsed, writeSidebarCollapsed, writeThemePref } from "@/lib/account-prefs";
import { useErrorMessage } from "@/lib/error-message";
import { updatePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { useAuthUser } from "@/hooks/use-auth-session";
import { AccountDataProvider, useAccountData } from "./account-data";
import { AccountUiContext, glassSurface, SPRING } from "./account-ui";
import { AccountWallpaper } from "./account-wallpaper";
import { CommandPalette } from "./command-palette";
import { Avatar, PANEL_W, RAIL_W, shellSurface, SidebarContent, SidebarToggle, type SidebarUser } from "./glass-sidebar";
import { ACCOUNT_NAV, isNavActive } from "./nav-config";
import { NotificationsPanel } from "./notifications-panel";

/**
 * Shell dasbor customer (DESIGN.md §2.6): wallpaper putih/navy dengan cahaya pink-biru Wavy, sidebar kaca menempel di
 * kiri setinggi layar (rail 64px <-> panel 256px, spring, toggle ‹/› di sidebar), command palette & notifikasi dari
 * header halaman. < lg: bottom tab bar menempel di bawah; tab Akun membuka sheet Profil/Pengaturan/Keluar.
 * Route, data, dan logika halaman akun tidak berubah; shell hanya membungkus.
 */
export function AccountShell({ children }: { children: ReactNode }) {
  return (
    <AccountDataProvider>
      <ShellFrame>{children}</ShellFrame>
    </AccountDataProvider>
  );
}

function ShellFrame({ children }: { children: ReactNode }) {
  const t = useTranslations("Account.shell");
  const router = useRouter();
  const pathname = usePathname();
  const dark = useResolvedDark();
  const [collapsed, setCollapsed] = useSidebarCollapsed();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  // animasi lebar hanya saat user menekan toggle; nilai tersimpan saat halaman dimuat langsung dipakai
  const [userToggled, setUserToggled] = useState(false);
  const { me, pendingCount, prefs } = useAccountData();
  const locale = useLocale();
  const errorMessage = useErrorMessage();

  // Pengaturan tersimpan di akun -> salin ke perangkat sekali per muat (perangkat baru langsung ikut).
  // Bahasa: pindah ke bahasa akun sekali per sesi tab; setelah itu pilihan di URL dihormati.
  const synced = useRef(false);
  useEffect(() => {
    const p = prefs.data;
    if (!p || synced.current) return;
    synced.current = true;
    writeThemePref(p.theme);
    writeSidebarCollapsed(p.sidebar === "rail");
    let first = true;
    try {
      first = sessionStorage.getItem("wavy_locale_synced") !== "1";
      sessionStorage.setItem("wavy_locale_synced", "1");
    } catch {
      /* tanpa sessionStorage: tetap ikut bahasa akun */
    }
    if (first && p.locale && p.locale !== locale) router.replace(`${pathname}${window.location.search}`, { locale: p.locale });
  }, [prefs.data, locale, pathname, router]);

  // profil terbaru dari GET /me; salinan localStorage diutamakan (diperbarui setelah form profil disimpan)
  const stored = useAuthUser<{ name?: string; email?: string; avatar_url?: string | null }>();
  const email = stored?.email ?? me.data?.email;
  const user: SidebarUser = {
    name: stored?.name || me.data?.name || email?.split("@")[0] || t("fallbackName"),
    email,
    avatar_url: stored?.avatar_url !== undefined ? stored.avatar_url : me.data?.avatar_url,
  };

  useEffect(() => {
    if (!getAuthToken()) router.replace("/auth/login");
  }, [router]);

  // ⌘K / Ctrl+K: buka/tutup command palette di mana pun dalam dasbor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setNotifOpen(false);
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Esc menutup sheet Akun (HP)
  useEffect(() => {
    if (!sheetOpen) return;
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [sheetOpen]);

  const logout = useCallback(() => {
    clearAuthSession();
    fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    toast.success(t("loggedOut"));
    router.push("/");
  }, [router, t]);

  const openPalette = useCallback(() => {
    setNotifOpen(false);
    setSheetOpen(false);
    setPaletteOpen(true);
  }, []);
  const openNotifications = useCallback(() => {
    setPaletteOpen(false);
    setSheetOpen(false);
    setNotifOpen(true);
  }, []);
  const closeNotifications = useCallback(() => setNotifOpen(false), []);
  const ui = useMemo(() => ({ openPalette, openNotifications }), [openPalette, openNotifications]);

  const toggle = () => {
    setUserToggled(true);
    setCollapsed(!collapsed);
    // sama dengan Pengaturan > Sidebar: tersimpan di akun
    updatePreferences({ sidebar: collapsed ? "panel" : "rail" }).then(
      (saved) => prefs.mutate(() => saved),
      (e) => toast.error(errorMessage(e))
    );
  };
  const width = collapsed ? RAIL_W : PANEL_W;

  const bottomItems = [
    { href: "/home", key: "home", icon: House, badge: 0 },
    { href: "/tickets", key: "tickets", icon: Ticket, badge: 0 },
    { href: "/orders", key: "orders", icon: Receipt, badge: pendingCount },
    { href: "/concerts", key: "concerts", icon: Compass, badge: 0 },
  ] as const;
  const accountItems = ACCOUNT_NAV.find((g) => g.key === "account")?.items ?? [];
  const accountActive = accountItems.some((i) => isNavActive(pathname, i.href));
  const tabClass = (active: boolean) =>
    cn(
      "flex min-w-0 flex-col items-center gap-0.5 py-1.5 text-[10.5px] font-medium outline-none transition-colors focus-visible:text-foreground",
      active ? "text-primary" : "text-muted-foreground hover:text-foreground"
    );

  return (
    <MotionConfig reducedMotion="user">
      <AccountUiContext.Provider value={ui}>
        <motion.div
          className={cn("account-theme relative isolate min-h-dvh text-foreground", dark && "dark")}
          style={{ colorScheme: dark ? "dark" : "light", "--sb": `${width}px` } as CSSProperties}
          animate={{ "--sb": `${width}px` } as never}
          transition={userToggled ? SPRING : { duration: 0 }}
        >
          <AccountWallpaper />

          {/* desktop: sidebar menempel di kiri, setinggi layar */}
          <aside
            id="account-sidebar"
            aria-label={t("navLabel")}
            style={{ width: "var(--sb)" }}
            className="account-sidebar fixed inset-y-0 left-0 z-40 hidden border-r border-shell-border px-2 pb-3 pt-3 lg:block"
          >
            <SidebarContent
              collapsed={collapsed}
              user={user}
              onLogout={logout}
              toggle={<SidebarToggle collapsed={collapsed} onToggle={toggle} />}
            />
          </aside>

          <div className="lg:pl-[var(--sb)]">
            <main className="mx-auto w-full max-w-[1200px] px-4 pb-24 pt-5 sm:px-6 sm:pt-7 lg:px-10 lg:pb-12 lg:pt-8">{children}</main>
          </div>

          {/* < lg: bottom tab bar menempel di bawah; tab Akun membuka sheet */}
          <nav
            aria-label={t("navLabel")}
            className={cn(shellSurface, "fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t px-1 pt-1 lg:hidden")}
            style={{ paddingBottom: "max(4px, env(safe-area-inset-bottom))" }}
          >
            {bottomItems.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link key={item.key} href={item.href} aria-current={active ? "page" : undefined} className={tabClass(active)}>
                  <span className="relative">
                    <item.icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.9} />
                    {item.badge > 0 && (
                      <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-semibold tabular-nums text-primary-foreground ring-2 ring-background">
                        {item.badge > 9 ? "9+" : item.badge}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate">{t(`nav.${item.key}`)}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              aria-controls="account-sheet"
              className={tabClass(accountActive)}
            >
              <Avatar user={user} className={cn("size-5 text-[10px]", accountActive && "ring-2 ring-primary")} />
              <span className="max-w-full truncate">{t("group.account")}</span>
            </button>
          </nav>

          <AnimatePresence>
            {sheetOpen && (
              <div className="fixed inset-0 z-50 lg:hidden" id="account-sheet" role="dialog" aria-modal="true" aria-label={t("group.account")}>
                <motion.button
                  type="button"
                  aria-label={t("closeMenu")}
                  onClick={() => setSheetOpen(false)}
                  className="absolute inset-0 bg-black/35"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
                <motion.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={SPRING}
                  className={cn(glassSurface, "absolute inset-x-0 bottom-0 rounded-t-[22px] border-x-0 border-b-0 px-3 pt-2 text-foreground")}
                  style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
                >
                  <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted-foreground/30" />
                  <div className="flex items-center gap-3 px-2 pb-3">
                    <Avatar user={user} className="size-10 text-[15px]" />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[15px] font-semibold">{user.name}</p>
                      {user.email && <p className="truncate text-[12.5px] text-muted-foreground">{user.email}</p>}
                    </div>
                  </div>
                  <ul className="space-y-0.5 border-t border-shell-border pt-2">
                    {accountItems.map((item) => {
                      const active = isNavActive(pathname, item.href);
                      return (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            onClick={() => setSheetOpen(false)}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex h-11 items-center gap-3 rounded-xl px-3 text-[14.5px] transition-colors",
                              active ? "bg-primary/10 font-medium text-primary" : "hover:bg-shell-hover"
                            )}
                          >
                            <item.icon className="h-[18px] w-[18px]" />
                            <span className="flex-1">{t(`nav.${item.key}`)}</span>
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          </Link>
                        </li>
                      );
                    })}
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setSheetOpen(false);
                          logout();
                        }}
                        className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[14.5px] text-destructive transition-colors hover:bg-destructive/10"
                      >
                        <LogOut className="h-[18px] w-[18px]" />
                        {t("logout")}
                      </button>
                    </li>
                  </ul>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
          <NotificationsPanel open={notifOpen} onClose={closeNotifications} />
        </motion.div>
      </AccountUiContext.Provider>
    </MotionConfig>
  );
}
