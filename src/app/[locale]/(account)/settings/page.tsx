"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { LocaleToggle } from "@/components/i18n/locale-switcher";
import { clearAuthSession } from "@/lib/api";
import { useAuthUser } from "@/hooks/use-auth-session";

// Pengaturan akun (terpisah dari Profil): bahasa tampilan dan sesi login.
export default function SettingsPage() {
  const t = useTranslations("Account.settings");
  const router = useRouter();
  const user = useAuthUser<{ email?: string }>();

  function logout() {
    clearAuthSession();
    fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    toast.success(t("loggedOut"));
    router.push("/");
  }

  const row = "flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between";

  return (
    <div className="mx-auto max-w-3xl space-y-6 sm:space-y-8">
      <header>
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </header>

      <section className="divide-y divide-border rounded-xl border border-border bg-background p-4 sm:p-6">
        <div className={row}>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{t("language")}</h2>
            <p className="text-xs text-muted-foreground">{t("languageHint")}</p>
          </div>
          <div className="self-start sm:self-auto">
            <LocaleToggle />
          </div>
        </div>
        <div className={row}>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">{t("session")}</h2>
            <p className="truncate text-xs text-muted-foreground">
              {user?.email ? t("sessionHint", { email: user.email }) : t("sessionHintFallback")}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-destructive/30 px-4 py-2 text-xs font-bold text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t("logout")}
          </button>
        </div>
      </section>
    </div>
  );
}
