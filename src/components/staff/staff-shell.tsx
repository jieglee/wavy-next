"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CalendarCheck, History, LogOut, UserRound, type LucideIcon } from "lucide-react";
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
 * Kerangka mode staff web (petugas gate), sama dengan Backstage: sidebar kiri di desktop (merek, identitas petugas,
 * menu, bahasa, Keluar); di HP header tipis + bar bawah (dipegang satu tangan di gate). Sesi dicek ke
 * GET /staff/me: token habis -> login lagi, akun dinonaktifkan -> keluar.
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

  const brand = (
    <Link href="/staff" className="flex items-center gap-2">
      <WavyIcon size={26} />
      <span className="font-display text-lg font-bold tracking-tight text-foreground">Wavy</span>
      <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("brand")}</span>
    </Link>
  );

  return (
    <StaffContext.Provider value={{ account, setAccount, signOut }}>
      <div className="flex min-h-dvh bg-surface">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-border bg-background p-4 md:flex">
          <div className="space-y-6">
            <div className="px-2 pt-2">{brand}</div>
            <div className="rounded-xl border border-border bg-surface px-3 py-2">
              <p className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("role")}</p>
              {account ? (
                <>
                  <p className="truncate text-sm font-semibold text-foreground">{account.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{account.organizer.name}</p>
                </>
              ) : (
                <div className="mt-1 h-8 w-28 animate-pulse rounded bg-muted" aria-hidden />
              )}
            </div>
            <nav aria-label={t("brand")}>
              <ul className="space-y-0.5">
                {NAV.map(({ href, key, icon: Icon }) => (
                  <li key={key}>
                    <Link
                      href={href}
                      aria-current={active(href) ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
                        active(href)
                          ? "bg-gradient-to-r from-primary to-primary-glow font-semibold text-primary-foreground shadow-md shadow-primary/20"
                          : "text-muted-foreground hover:bg-info-subtle hover:text-info"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{t(`nav.${key}`)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 px-3">
              <span className="font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">{t("language")}</span>
              <LocaleToggle />
            </div>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="h-4 w-4" />
              {t("account.logout")}
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur md:hidden">
            {brand}
            <div className="flex items-center gap-1">
              <LocaleToggle />
              <button
                type="button"
                onClick={() => signOut()}
                aria-label={t("account.logout")}
                className="rounded-lg p-2 text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </header>
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-10 md:pt-8 lg:px-8">{children}</main>
        </div>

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
