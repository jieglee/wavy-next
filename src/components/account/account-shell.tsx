"use client";

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { House, Menu, Receipt, Ticket, Compass } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { clearAuthSession, getAuthToken } from "@/lib/api";
import { useResolvedDark, useSidebarCollapsed } from "@/lib/account-prefs";
import { cn } from "@/lib/utils";
import { useAuthUser } from "@/hooks/use-auth-session";
import { AccountDataProvider, useAccountData } from "./account-data";
import { AccountUiContext, SPRING } from "./account-ui";
import { AccountWallpaper } from "./account-wallpaper";
import { CommandPalette } from "./command-palette";
import { glassPanel, PANEL_W, RAIL_W, SidebarContent, SidebarToggle, type SidebarUser } from "./glass-sidebar";
import { isNavActive } from "./nav-config";
import { NotificationsPanel } from "./notifications-panel";

/**
 * Shell dasbor customer gaya macOS (DESIGN.md §2.6): wallpaper poster konser terdekat, sidebar kaca maroon yang
 * melayang (rail 56px <-> panel 260px, spring), command palette ⌘K, panel notifikasi. < lg: bottom bar kaca + drawer.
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  // animasi lebar hanya saat user menekan toggle; nilai tersimpan saat halaman dimuat langsung dipakai
  const [userToggled, setUserToggled] = useState(false);
  const { me, pendingCount } = useAccountData();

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

  const logout = useCallback(() => {
    clearAuthSession();
    fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    toast.success(t("loggedOut"));
    router.push("/");
  }, [router, t]);

  const openPalette = useCallback(() => {
    setNotifOpen(false);
    setDrawerOpen(false);
    setPaletteOpen(true);
  }, []);
  const openNotifications = useCallback(() => {
    setPaletteOpen(false);
    setDrawerOpen(false);
    setNotifOpen(true);
  }, []);
  const closeNotifications = useCallback(() => setNotifOpen(false), []);
  const ui = useMemo(() => ({ openPalette, openNotifications }), [openPalette, openNotifications]);

  const toggle = () => {
    setUserToggled(true);
    setCollapsed(!collapsed);
  };
  const width = collapsed ? RAIL_W : PANEL_W;

  const sidebarProps = { user, onSearch: openPalette, onNotifications: openNotifications, onLogout: logout };

  const bottomItems = [
    { href: "/home", key: "home", icon: House, badge: 0 },
    { href: "/tickets", key: "tickets", icon: Ticket, badge: 0 },
    { href: "/orders", key: "orders", icon: Receipt, badge: pendingCount },
    { href: "/concerts", key: "concerts", icon: Compass, badge: 0 },
  ] as const;

  return (
    <MotionConfig reducedMotion="user">
      <AccountUiContext.Provider value={ui}>
        <motion.div
          className={cn("relative isolate min-h-dvh text-foreground", dark && "dark")}
          style={{ colorScheme: dark ? "dark" : "light", "--sb": `${width}px` } as CSSProperties}
          animate={{ "--sb": `${width}px` } as never}
          transition={userToggled ? SPRING : { duration: 0 }}
        >
          <AccountWallpaper />

          {/* desktop: panel kaca melayang 12px dari tepi layar */}
          <aside
            id="account-sidebar"
            aria-label={t("navLabel")}
            style={{ width: "var(--sb)" }}
            className={cn(glassPanel, "fixed bottom-3 left-3 top-3 z-40 hidden rounded-[22px] px-2 py-2.5 lg:block")}
          >
            <SidebarContent collapsed={collapsed} {...sidebarProps} />
            <SidebarToggle collapsed={collapsed} onToggle={toggle} />
          </aside>

          <main className="mx-auto w-full max-w-[1240px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-12 lg:pl-[calc(var(--sb)+40px)] lg:pr-8 lg:pt-8">
            {children}
          </main>

          {/* < lg: bottom bar kaca; "Lainnya" membuka drawer berisi panel lengkap */}
          <nav
            aria-label={t("navLabel")}
            className={cn(glassPanel, "fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-[20px] p-1.5 lg:hidden")}
            style={{ paddingBottom: "max(6px, env(safe-area-inset-bottom))" }}
          >
            {bottomItems.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-w-0 flex-col items-center gap-0.5 rounded-[14px] py-1.5 text-[10.5px] font-medium transition-colors",
                    active ? "bg-white/[0.18] text-white ring-1 ring-inset ring-white/20" : "text-white/75 hover:text-white"
                  )}
                >
                  <span className="relative">
                    <item.icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.9} />
                    {item.badge > 0 && (
                      <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-semibold tabular-nums text-primary-foreground ring-2 ring-wine">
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
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="account-drawer"
              className="flex min-w-0 flex-col items-center gap-0.5 rounded-[14px] py-1.5 text-[10.5px] font-medium text-white/75 hover:text-white"
            >
              <Menu className="h-5 w-5" strokeWidth={1.9} />
              <span className="max-w-full truncate">{t("more")}</span>
            </button>
          </nav>

          <AnimatePresence>
            {drawerOpen && (
              <div className="fixed inset-0 z-50 lg:hidden" id="account-drawer" role="dialog" aria-modal="true" aria-label={t("navLabel")}>
                <motion.button
                  type="button"
                  aria-label={t("closeMenu")}
                  onClick={() => setDrawerOpen(false)}
                  className="absolute inset-0 bg-foreground/30"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                />
                <motion.div
                  initial={{ x: "-110%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "-110%" }}
                  transition={SPRING}
                  className={cn(glassPanel, "absolute bottom-3 left-3 top-3 w-[min(280px,calc(100vw-48px))] rounded-[22px] px-2 py-2.5")}
                >
                  <SidebarContent collapsed={false} {...sidebarProps} onNavigate={() => setDrawerOpen(false)} />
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
