"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { cn } from "@/lib/utils";
import { useAccountData } from "./account-data";
import { ACCOUNT_NAV, isNavActive, type AccountNavItem } from "./nav-config";

export const RAIL_W = 64;
export const PANEL_W = 256;

/** Permukaan bottom bar (HP): kaca putih / biru royal tua. Sidebar desktop memakai `.account-sidebar` (DESIGN.md §2.6). */
export const shellSurface =
  "border-glass-edge bg-shell text-foreground backdrop-blur-2xl backdrop-saturate-150 reduce-transparency:bg-background reduce-transparency:backdrop-blur-none";

export type SidebarUser = { name: string; email?: string; avatar_url?: string | null };

export function Avatar({ user, className }: { user: SidebarUser; className?: string }) {
  // foto gagal dimuat (URL kedaluwarsa / ditolak): tampilkan inisial, bukan ikon gambar rusak
  const [failed, setFailed] = useState<string | null>(null);
  return user.avatar_url && failed !== user.avatar_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto profil pengguna (Cloudinary, atau foto Google dari login Google; tanpa referrer supaya Google tidak menolak)
    <img src={user.avatar_url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(user.avatar_url ?? null)} className={cn("shrink-0 rounded-full object-cover ring-1 ring-shell-border", className)} />
  ) : (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-full bg-muted font-semibold text-foreground ring-1 ring-shell-border", className)}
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
  onLogout,
  toggle,
}: {
  collapsed: boolean;
  user: SidebarUser;
  onLogout: () => void;
  toggle?: ReactNode;
}) {
  const t = useTranslations("Account.shell");
  const pathname = usePathname();
  const { pendingCount } = useAccountData();

  const count = (item: AccountNavItem) => (item.badge === "pending" ? pendingCount : 0);

  // ikon selalu di x yang sama (padding 12px), jadi rail <-> panel terasa satu gerakan
  const rowClass = (active: boolean) =>
    cn(
      "group/item relative flex h-9 w-full items-center gap-3 rounded-[10px] px-3 text-[13.5px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring",
      active
        ? "bg-primary font-medium text-primary-foreground shadow-md shadow-primary/30"
        : "text-muted-foreground hover:bg-shell-hover hover:text-foreground"
    );

  const tooltip = (label: string) =>
    collapsed && (
      <span
        role="tooltip"
        className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1 text-xs font-medium text-background opacity-0 shadow-lg transition-opacity duration-150 group-hover/item:opacity-100 group-focus-visible/item:opacity-100"
      >
        {label}
      </span>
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
      {/* merek + toggle ciut/lebar */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2">
        <Link
          href="/home"
          aria-label={collapsed ? "Wavy" : undefined}
          className="flex min-w-0 items-center gap-2.5 rounded-[11px] px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[11px] border border-glass-edge bg-glass shadow-sm shadow-foreground/5">
            <WavyIcon size={22} />
          </span>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span {...fade} className="min-w-0 leading-tight">
                <span className="block font-display text-[15px] font-semibold tracking-tight">Wavy</span>
                <span className="block truncate text-[11.5px] text-muted-foreground">{t("subtitle")}</span>
              </motion.span>
            )}
          </AnimatePresence>
        </Link>
        {!collapsed && toggle}
      </div>
      {collapsed && toggle && <div className="mt-2 flex justify-center">{toggle}</div>}

      {/* grup menu, mulai dari atas */}
      <nav aria-label={t("navLabel")} className={cn("mt-5 min-h-0 flex-1", collapsed ? "overflow-visible" : "scrollbar-hide overflow-y-auto")}>
        {ACCOUNT_NAV.map((g, gi) => (
          <div key={g.key} className={cn(gi > 0 && "mt-4")}>
            <div className="relative flex h-6 items-center px-3" aria-hidden={collapsed}>
              <AnimatePresence initial={false} mode="popLayout">
                {collapsed ? (
                  <motion.span key="sep" {...fade} className="mx-auto h-px w-5 bg-shell-border" />
                ) : (
                  <motion.span key="title" {...fade} className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground/70">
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
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? (n ? t("withCount", { label: text, count: n }) : text) : undefined}
                      className={rowClass(active)}
                    >
                      <span className="relative flex shrink-0">
                        <item.icon className="h-[17px] w-[17px]" strokeWidth={active ? 2.2 : 1.9} />
                        {collapsed && n > 0 && (
                          <span
                            aria-hidden
                            className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-semibold tabular-nums text-primary-foreground ring-2 ring-brand-indigo-deep"
                          >
                            {badgeText(n)}
                          </span>
                        )}
                      </span>
                      {label(text)}
                      {!collapsed && n > 0 && (
                        <motion.span
                          {...fade}
                          className={cn(
                            "ml-auto rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums",
                            active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"
                          )}
                        >
                          {badgeText(n)}
                        </motion.span>
                      )}
                      {tooltip(text)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* bawah: kartu user = avatar + nama + Keluar */}
      <div className={cn("mt-3 flex shrink-0 items-center gap-2.5 border-t border-shell-border pt-3", collapsed ? "flex-col" : "px-1")}>
        <span className="group/item relative flex">
          <Avatar user={user} className="size-8 text-[13px]" />
          {tooltip(user.name)}
        </span>
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span {...fade} className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[13px] font-semibold">{user.name}</span>
              {user.email && <span className="block truncate text-[11.5px] text-muted-foreground">{user.email}</span>}
            </motion.span>
          )}
        </AnimatePresence>
        <button
          type="button"
          onClick={onLogout}
          aria-label={t("logout")}
          className="group/item relative flex size-8 shrink-0 items-center justify-center rounded-[10px] text-destructive outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive"
        >
          <LogOut className="h-4 w-4" />
          {tooltip(t("logout"))}
        </button>
      </div>
    </div>
  );
}

/** Tombol kecil ‹ / › untuk ciut/lebar (di samping logo, atau di bawahnya saat rail). */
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
      className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-shell-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {collapsed ? <ChevronRight className="h-4 w-4" strokeWidth={2.2} /> : <ChevronLeft className="h-4 w-4" strokeWidth={2.2} />}
    </button>
  );
}
