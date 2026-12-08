"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  BarChart3,
  CalendarDays,
  CalendarPlus,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  LineChart,
  LogOut,
  Medal,
  Menu,
  Mic2,
  ReceiptText,
  ScrollText,
  Ticket,
  UserRoundCheck,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { cn } from "@/lib/utils";
import { bsGet, setBackstageAccount, type BackstageAccount } from "@/lib/backstage-session";
import type { BackstageRole } from "@/lib/backstage-token";
import { useApiResource } from "@/hooks/use-api-resource";
import { useBackstageSession, useBackstageUnauthorized } from "@/hooks/use-backstage-session";

type NavItem = { href: string; key: string; icon: ComponentType<{ className?: string }>; exact?: boolean };
type NavGroup = { key: string; items: NavItem[]; roles: BackstageRole[] };

// Menu per role (PLAN-v3 "Pembagian menu"): menu yang bukan hak role tidak tampil; backend tetap menolak (403).
export const NAV_GROUPS: NavGroup[] = [
  {
    key: "platform",
    roles: ["admin"],
    items: [
      { href: "/backstage/platform", key: "platform", icon: BarChart3 },
      { href: "/backstage/organizers", key: "organizers", icon: ShieldCheck },
      { href: "/backstage/users", key: "users", icon: Users },
    ],
  },
  {
    key: "manage",
    roles: ["admin", "organizer"],
    items: [
      { href: "/backstage/dashboard", key: "dashboard", icon: LayoutDashboard },
      { href: "/backstage/events", key: "events", icon: CalendarDays, exact: true },
      { href: "/backstage/events/new", key: "newEvent", icon: CalendarPlus, exact: true },
      { href: "/backstage/tickets", key: "tickets", icon: Ticket },
      { href: "/backstage/orders", key: "orders", icon: ReceiptText },
      { href: "/backstage/analytics", key: "analytics", icon: LineChart },
      { href: "/backstage/artists", key: "artists", icon: Mic2 },
      { href: "/backstage/staff", key: "staff", icon: UserRoundCheck },
      { href: "/backstage/reports", key: "reports", icon: FileSpreadsheet },
    ],
  },
  {
    // Rekening & Informasi Legal milik EO (admin meninjau dokumen di Verifikasi EO)
    key: "finance",
    roles: ["organizer"],
    items: [
      { href: "/backstage/bank-account", key: "bankAccount", icon: Landmark },
      { href: "/backstage/legal", key: "legal", icon: ScrollText },
      { href: "/backstage/tier", key: "tier", icon: Medal },
    ],
  },
  {
    key: "account",
    roles: ["admin", "organizer"],
    items: [{ href: "/backstage/account", key: "account", icon: UserCog }],
  },
];

/** Shell Backstage (EO & admin): sidebar kiri di desktop, header + drawer menu di HP. */
export function BackstageShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Backstage.shell");
  const pathname = usePathname();
  const session = useBackstageSession();
  const [open, setOpen] = useState(false);
  const me = useApiResource(session.ready ? "backstage-me" : null, async () => {
    const acc = await bsGet<BackstageAccount>("/backstage/me");
    setBackstageAccount(acc);
    return acc;
  });
  useBackstageUnauthorized(me.error);

  const role = me.data?.role ?? session.role;
  const name = me.data?.name || session.name || session.email;
  const groups = NAV_GROUPS.filter((g) => role && g.roles.includes(role));
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  // "Daftar event" tetap aktif di ruang kerja event (/backstage/events/123/...)
  const active = (item: NavItem) =>
    isActive(item) || (item.key === "events" && /^\/backstage\/events\/\d+/.test(pathname));

  const nav = (onNavigate?: () => void) => (
    <nav aria-label={t("navLabel")} className="space-y-5">
      {groups.map((g) => (
        <div key={g.key}>
          <p className="mb-1.5 px-3 font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
            {t(`group.${g.key}`)}
          </p>
          <ul className="space-y-0.5">
            {g.items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active(item) ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                    active(item)
                      ? "bg-gradient-to-r from-primary to-primary-glow font-semibold text-primary-foreground shadow-md shadow-primary/20"
                      : "text-muted-foreground hover:bg-info-subtle hover:text-info"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{t(`nav.${item.key}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  const identity = (
    <div className="rounded-xl border border-border bg-surface px-3 py-2">
      <p className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
        {role ? t(`role.${role}`) : "—"}
      </p>
      {me.loading && !name ? (
        <div className="mt-1 h-4 w-24 animate-pulse rounded bg-muted" aria-hidden />
      ) : (
        <p className="truncate text-sm font-semibold text-foreground">{name || "—"}</p>
      )}
    </div>
  );

  const footer = (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-3">
        <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("language")}</span>
        <LocaleToggle />
      </div>
      <button
        type="button"
        onClick={session.logout}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
      >
        <LogOut className="h-4 w-4" />
        {t("logout")}
      </button>
    </div>
  );

  const brand = (
    <Link href="/backstage/dashboard" className="flex items-center gap-2">
      <WavyIcon size={26} />
      <span className="font-display text-lg font-bold tracking-tight text-foreground">{t("brand")}</span>
      <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("backstage")}</span>
    </Link>
  );

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-border bg-background p-4 md:flex">
        <div className="space-y-6">
          <div className="px-2 pt-2">{brand}</div>
          {identity}
          {nav()}
        </div>
        {footer}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:hidden">
          {brand}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={t("openMenu")}
            aria-expanded={open}
            aria-controls="backstage-drawer"
            className="rounded-lg p-2 text-foreground hover:bg-surface"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-6 sm:px-6 md:pb-10 lg:px-8">{children}</main>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={t("navLabel")} id="backstage-drawer">
          <button type="button" aria-label={t("closeMenu")} className="absolute inset-0 bg-foreground/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(20rem,88vw)] flex-col justify-between gap-6 overflow-y-auto bg-background p-4 shadow-xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                {identity}
                <button type="button" onClick={() => setOpen(false)} aria-label={t("closeMenu")} className="ml-2 rounded-lg p-2 hover:bg-surface">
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
  );
}
