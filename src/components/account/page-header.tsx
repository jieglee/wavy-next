"use client";

import type { ReactNode } from "react";
import { Bell, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAccountData } from "./account-data";
import { glassCard, useAccountUi } from "./account-ui";
import { cn } from "@/lib/utils";

/**
 * Header halaman dasbor akun (DESIGN.md §2.6): judul 28px semibold + subjudul abu kecil;
 * kanan: search kapsul (membuka command palette) dan tombol bulat notifikasi.
 */
export function AccountPageHeader({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  const t = useTranslations("Account.shell");
  const { openPalette, openNotifications } = useAccountUi();
  const { unreadCount } = useAccountData();

  return (
    <header className="mb-6 flex items-start gap-3 sm:mb-8 sm:items-center">
      <div className="min-w-0 flex-1">
        <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-foreground sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={openPalette}
          aria-label={t("search")}
          className={cn(
            glassCard,
            "group flex h-10 items-center gap-3 rounded-full p-1 text-sm text-muted-foreground transition-colors hover:text-foreground sm:w-60 sm:pl-4"
          )}
        >
          <span className="hidden flex-1 truncate text-left sm:block">{t("searchPlaceholder")}</span>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
            <Search className="h-4 w-4" strokeWidth={2.2} />
          </span>
        </button>
        <button
          type="button"
          onClick={openNotifications}
          aria-label={unreadCount ? t("notificationsUnread", { count: unreadCount }) : t("notifications")}
          className={cn(glassCard, "relative flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-card")}
        >
          <Bell className="h-[18px] w-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-starburst px-1 text-[10px] font-semibold tabular-nums text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
