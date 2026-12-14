"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalendarCheck, History, UserRound, type LucideIcon } from "lucide-react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { clearStaffSession, setStaffAccount, stGet, type StaffAccount } from "@/lib/staff-session";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { useAdminError } from "@/hooks/use-admin-error";

type Ctx = { account: StaffAccount | null; setAccount: (a: StaffAccount) => void; signOut: (reason?: "expired" | "inactive") => void };
const StaffContext = createContext<Ctx | null>(null);

export function useStaff() {
  const ctx = useContext(StaffContext);
  if (!ctx) throw new Error("useStaff dipakai di luar StaffShell");
  return ctx;
}

/** Pesan error mode staff: kode Backstage (Studio.errors) + kode khusus staff. */
export function useStaffError() {
  const t = useTranslations("StaffWeb.errors");
  const base = useAdminError();
  return useCallback(
    (err: unknown) =>
      err instanceof ApiError && (err.code === "NOT_ASSIGNED" || err.code === "STAFF_INACTIVE") ? t(err.code) : base(err),
    [t, base]
  );
}

const NAV: { href: "/staff" | "/staff/history" | "/staff/account"; key: "events" | "history" | "account"; icon: LucideIcon }[] = [
  { href: "/staff", key: "events", icon: CalendarCheck },
  { href: "/staff/history", key: "history", icon: History },
  { href: "/staff/account", key: "account", icon: UserRound },
];

/**
 * Kerangka mode staff web (petugas gate). Header tipis dengan merek + nama petugas; navigasi di header (desktop)
 * dan bar bawah (HP, karena dipakai di gate). Sesi dicek ke GET /staff/me: token habis -> login lagi,
 * akun dinonaktifkan -> keluar.
 */
export function StaffShell({ children }: { children: ReactNode }) {
  const t = useTranslations("StaffWeb");
  const router = useRouter();
  const pathname = usePathname();
  const [account, setAccountState] = useState<StaffAccount | null>(null);

  const signOut = useCallback(
    (reason?: "expired" | "inactive") => {
      clearStaffSession();
      router.replace(reason ? `/staff/login?reason=${reason}` : "/staff/login");
    },
    [router]
  );
  const setAccount = useCallback((a: StaffAccount) => {
    setStaffAccount(a);
    setAccountState(a);
  }, []);

  useEffect(() => {
    stGet<StaffAccount>("/staff/me")
      .then((me) => (me.is_active ? setAccount(me) : signOut("inactive")))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) signOut("expired");
        if (err instanceof ApiError && err.status === 403) signOut("inactive");
      });
  }, [setAccount, signOut]);

  const active = (href: string) => (href === "/staff" ? pathname === "/staff" || pathname.startsWith("/staff/events") : pathname.startsWith(href));

  return (
    <StaffContext.Provider value={{ account, setAccount, signOut }}>
      <div className="min-h-dvh bg-surface pb-24 md:pb-10">
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4">
            <Link href="/staff" className="flex items-center gap-2">
              <WavyIcon size={24} />
              <span className="font-display text-lg font-bold tracking-tight text-foreground">Wavy</span>
            </Link>
            <span className="rounded-full bg-stage px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-primary-foreground">
              {t("brand")}
            </span>
            <nav aria-label={t("brand")} className="ml-6 hidden items-center gap-1 md:flex">
              {NAV.map(({ href, key, icon: Icon }) => (
                <Link
                  key={key}
                  href={href}
                  aria-current={active(href) ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition",
                    active(href) ? "bg-foreground text-background" : "text-muted-foreground hover:bg-surface hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {t(`nav.${key}`)}
                </Link>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-3">
              {account && (
                <div className="hidden text-right leading-tight sm:block">
                  <p className="text-sm font-semibold text-foreground">{account.name}</p>
                  <p className="text-xs text-muted-foreground">{account.organizer.name}</p>
                </div>
              )}
              <LocaleToggle />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 py-6 md:py-8">{children}</main>

        {/* bar bawah di HP: petugas memegang HP dengan satu tangan di gate */}
        <nav
          aria-label={t("brand")}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        >
          <div className="grid grid-cols-3">
            {NAV.map(({ href, key, icon: Icon }) => (
              <Link
                key={key}
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold",
                  active(href) ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" />
                {t(`nav.${key}`)}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </StaffContext.Provider>
  );
}
