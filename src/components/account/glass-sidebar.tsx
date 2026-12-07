"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, ChevronLeft, ChevronRight, LogOut, MoreHorizontal, Search, Settings, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { cn } from "@/lib/utils";
import { useAccountData } from "./account-data";
import { ACCOUNT_NAV, isNavActive, type AccountNavItem } from "./nav-config";

export const RAIL_W = 56;
export const PANEL_W = 260;

/** Panel kaca maroon (DESIGN.md §2.6). Tanpa transparansi (preferensi sistem) -> maroon solid. */
export const glassPanel =
  "border border-white/15 bg-wine/75 text-white shadow-2xl shadow-black/25 backdrop-blur-2xl backdrop-saturate-150 reduce-transparency:bg-wine reduce-transparency:backdrop-blur-none";

export type SidebarUser = { name: string; email?: string; avatar_url?: string | null };

export function Avatar({ user, className }: { user: SidebarUser; className?: string }) {
  return user.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto profil Cloudinary milik pengguna
    <img src={user.avatar_url} alt="" className={cn("shrink-0 rounded-full object-cover ring-1 ring-white/30", className)} />
  ) : (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-full bg-white/20 font-semibold text-white ring-1 ring-white/30", className)}
    >
      {user.name.charAt(0).toUpperCase()}
    </span>
  );
}

const fade = { initial: { opacity: 0 }, animate: { opacity: 1, transition: { delay: 0.08, duration: 0.18 } }, exit: { opacity: 0, transition: { duration: 0.08 } } };

const badgeText = (n: number) => (n > 9 ? "9+" : String(n));

/** Isi sidebar. `collapsed` = rail (ikon saja, tooltip saat hover/fokus). */
export function SidebarContent({
  collapsed,
  user,
  onSearch,
  onNotifications,
  onLogout,
  onNavigate,
}: {
  collapsed: boolean;
  user: SidebarUser;
  onSearch: () => void;
  onNotifications: () => void;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  const t = useTranslations("Account.shell");
  const pathname = usePathname();
  const { pendingCount, unreadCount } = useAccountData();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [menuOpen]);

  const count = (item: AccountNavItem) => (item.badge === "pending" ? pendingCount : 0);

  // baris ikon + label: ikon selalu di x yang sama (padding 12px), jadi rail <-> panel terasa satu gerakan
  const rowClass = (active: boolean) =>
    cn(
      "group/item relative flex h-9 w-full items-center gap-3 rounded-[10px] px-2.5 text-[13.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-white/60",
      active ? "bg-white/[0.18] text-white shadow-sm shadow-black/10 ring-1 ring-inset ring-white/20" : "text-white/80 hover:bg-white/10 hover:text-white"
    );

  const tooltip = (label: string) =>
    collapsed && (
      <span
        role="tooltip"
        className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-wine px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
      >
        {label}
      </span>
    );

  const cornerBadge = (n: number, tone: "primary" | "starburst") =>
    collapsed &&
    n > 0 && (
      <span
        aria-hidden
        className={cn(
          "absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-semibold tabular-nums text-primary-foreground ring-2 ring-wine",
          tone === "primary" ? "bg-primary" : "bg-starburst"
        )}
      >
        {badgeText(n)}
      </span>
    );

  const pillBadge = (n: number, tone: "primary" | "starburst") =>
    !collapsed &&
    n > 0 && (
      <motion.span
        {...fade}
        className={cn(
          "ml-auto rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums text-primary-foreground",
          tone === "primary" ? "bg-primary" : "bg-starburst"
        )}
      >
        {badgeText(n)}
      </motion.span>
    );

  const label = (text: string) => (
    <AnimatePresence initial={false}>
      {!collapsed && (
        <motion.span {...fade} className="min-w-0 truncate">
          {text}
        </motion.span>
      )}
    </AnimatePresence>
  );

  return (
    <div className="flex h-full flex-col">
      {/* merek */}
      <Link
        href="/home"
        onClick={onNavigate}
        aria-label={collapsed ? "Wavy" : undefined}
        className="flex h-12 shrink-0 items-center gap-2.5 px-0.5 outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-white shadow-sm shadow-black/20">
          <WavyIcon size={22} />
        </span>
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span {...fade} className="min-w-0 leading-tight">
              <span className="block font-display text-[15px] font-semibold tracking-tight">Wavy</span>
              <span className="block truncate text-[11.5px] text-white/60">{t("subtitle")}</span>
            </motion.span>
          )}
        </AnimatePresence>
      </Link>

      {/* search: kapsul kaca + ⌘K; di rail jadi tombol ikon */}
      <div className="mt-3 shrink-0 px-0">
        <button type="button" onClick={onSearch} aria-label={t("search")} className={cn(rowClass(false), "bg-white/[0.08] ring-1 ring-inset ring-white/10")}>
          <Search className="h-4 w-4 shrink-0 text-white/80" />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span {...fade} className="flex min-w-0 flex-1 items-center justify-between gap-2 text-white/55">
                <span className="truncate">{t("searchPlaceholder")}</span>
                <kbd className="rounded-md border border-white/15 bg-white/10 px-1.5 py-px font-sans text-[10.5px] text-white/70">⌘K</kbd>
              </motion.span>
            )}
          </AnimatePresence>
          {tooltip(t("search"))}
        </button>
      </div>

      {/* grup menu */}
      <nav aria-label={t("navLabel")} className={cn("mt-4 min-h-0 flex-1", collapsed ? "overflow-visible" : "scrollbar-hide overflow-y-auto")}>
        {ACCOUNT_NAV.map((g, gi) => (
          <div key={g.key} className={cn(gi > 0 && "mt-3")}>
            <div className="relative flex h-6 items-center px-2.5" aria-hidden={collapsed}>
              <AnimatePresence initial={false} mode="popLayout">
                {collapsed ? (
                  <motion.span key="sep" {...fade} className="mx-auto h-px w-5 bg-white/20" />
                ) : (
                  <motion.span key="title" {...fade} className="text-[11px] font-semibold uppercase tracking-[0.08em] text-white/45">
                    {t(`group.${g.key}`)}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
            <ul className="mt-1 space-y-0.5">
              {g.items.map((item) => {
                const active = isNavActive(pathname, item.href);
                const text = t(`nav.${item.key}`);
                const n = count(item);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? (n ? t("withCount", { label: text, count: n }) : text) : undefined}
                      className={rowClass(active)}
                    >
                      <span className="relative flex shrink-0">
                        <item.icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.2 : 1.9} />
                        {cornerBadge(n, "primary")}
                      </span>
                      {label(text)}
                      {pillBadge(n, "primary")}
                      {tooltip(text)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* bawah: notifikasi + kartu user */}
      <div className="mt-3 shrink-0 space-y-1.5 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={onNotifications}
          aria-label={collapsed ? (unreadCount ? t("notificationsUnread", { count: unreadCount }) : t("notifications")) : undefined}
          className={rowClass(false)}
        >
          <span className="relative flex shrink-0">
            <Bell className="h-[17px] w-[17px]" strokeWidth={1.9} />
            {cornerBadge(unreadCount, "starburst")}
          </span>
          {label(t("notifications"))}
          {pillBadge(unreadCount, "starburst")}
          {tooltip(t("notifications"))}
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={t("userMenu", { name: user.name })}
            className={cn(
              "group/item relative flex w-full items-center gap-2.5 rounded-xl p-1 text-left outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60",
              !collapsed && "bg-white/[0.08] ring-1 ring-inset ring-white/10"
            )}
          >
            <Avatar user={user} className="size-8 text-[13px]" />
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.span {...fade} className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-[13px] font-semibold">{user.name}</span>
                    {user.email && <span className="block truncate text-[11.5px] text-white/60">{user.email}</span>}
                  </span>
                  <MoreHorizontal className="h-4 w-4 shrink-0 text-white/70" />
                </motion.span>
              )}
            </AnimatePresence>
            {tooltip(user.name)}
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.1 } }}
                transition={{ duration: 0.16 }}
                className={cn(
                  glassPanel,
                  "absolute z-50 w-52 rounded-xl p-1 text-[13px]",
                  collapsed ? "bottom-0 left-full ml-3" : "bottom-full left-0 mb-2"
                )}
              >
                {[
                  { href: "/me", icon: UserRound, text: t("nav.profile") },
                  { href: "/settings", icon: Settings, text: t("nav.settings") },
                ].map((m) => (
                  <Link
                    key={m.href}
                    role="menuitem"
                    href={m.href}
                    onClick={() => {
                      setMenuOpen(false);
                      onNavigate?.();
                    }}
                    className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-white/90 hover:bg-white/15"
                  >
                    <m.icon className="h-4 w-4" />
                    {m.text}
                  </Link>
                ))}
                <div className="my-1 h-px bg-white/10" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-white/90 hover:bg-white/15"
                >
                  <LogOut className="h-4 w-4" />
                  {t("logout")}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

/** Tombol bulat ‹ / › di tepi kanan panel untuk ciut/lebar. */
export function SidebarToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const t = useTranslations("Account.shell");
  const text = collapsed ? t("expandSidebar") : t("collapseSidebar");
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={text}
      title={text}
      aria-expanded={!collapsed}
      aria-controls="account-sidebar"
      className="absolute -right-3 top-1/2 z-10 -translate-y-1/2 flex size-6 items-center justify-center rounded-full border border-white/25 bg-wine text-white shadow-md shadow-black/30 transition-transform hover:scale-110 hover:-translate-y-1/2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
    >
      {collapsed ? <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.5} /> : <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.5} />}
    </button>
  );
}
