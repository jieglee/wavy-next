"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ChevronRight, FileText, LogOut, Mail, MessageCircle, Monitor, Moon, ShieldCheck, Sun } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { clearAuthSession } from "@/lib/api";
import { useErrorMessage } from "@/lib/error-message";
import { writeSidebarCollapsed, writeThemePref } from "@/lib/account-prefs";
import { updatePreferences, type NotifyKey, type Preferences } from "@/lib/preferences";
import { useAuthUser } from "@/hooks/use-auth-session";
import { ErrorState, LoadingState } from "@/components/states/async-states";
import { useAccountData } from "@/components/account/account-data";
import { glassCard, staggerParent } from "@/components/account/account-ui";
import { AccountPageHeader } from "@/components/account/page-header";
import { InsetGroup, InsetRow, MacSwitch, Segmented } from "@/components/account/settings-ui";
import { cn } from "@/lib/utils";

type Group = "appearance" | "notifications";

/**
 * Pengaturan (gaya System Settings, DESIGN.md §2.6). Semua pilihan tersimpan di akun (PATCH /me/preferences)
 * begitu diubah; gagal = kembali ke nilai lama + pesan error (tanpa toast sukses).
 * Tema & sidebar juga disalin ke perangkat supaya langsung berlaku.
 */
export default function SettingsPage() {
  const t = useTranslations("Account.settings");
  const { prefs } = useAccountData();

  return (
    <>
      <AccountPageHeader title={t("title")} subtitle={t("subtitle")} />
      {prefs.loading ? (
        <div className={cn(glassCard, "max-w-2xl p-5")}>
          <LoadingState rows={5} />
        </div>
      ) : prefs.error !== undefined || !prefs.data ? (
        <ErrorState error={prefs.error} onRetry={prefs.reload} />
      ) : (
        <SettingsForm value={prefs.data} onSaved={(p) => prefs.mutate(() => p)} />
      )}
    </>
  );
}

function SettingsForm({ value, onSaved }: { value: Preferences; onSaved: (p: Preferences) => void }) {
  const t = useTranslations("Account.settings");
  const tl = useTranslations("Locale");
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale() as "id" | "en";
  const user = useAuthUser<{ email?: string }>();
  // nilai yang tampil (langsung berubah saat diklik); kembali ke nilai server kalau simpan gagal
  const [draft, setDraft] = useState<Preferences>(value);
  const [status, setStatus] = useState<Partial<Record<Group, "saving" | "saved">>>({});

  async function save(group: Group, patch: Partial<Omit<Preferences, "locale">> & { locale?: "id" | "en" }) {
    const before = draft;
    setDraft({ ...draft, ...patch });
    setStatus((s) => ({ ...s, [group]: "saving" }));
    try {
      const saved = await updatePreferences(patch);
      onSaved(saved);
      setDraft(saved);
      setStatus((s) => ({ ...s, [group]: "saved" }));
      return saved;
    } catch (e) {
      setDraft(before);
      setStatus((s) => ({ ...s, [group]: undefined }));
      toast.error(errorMessage(e));
      return null;
    }
  }

  const setTheme = async (theme: Preferences["theme"]) => {
    const prev = draft.theme;
    writeThemePref(theme);
    if (!(await save("appearance", { theme }))) writeThemePref(prev);
  };
  const setSidebar = async (sidebar: Preferences["sidebar"]) => {
    const prev = draft.sidebar;
    writeSidebarCollapsed(sidebar === "rail");
    if (!(await save("appearance", { sidebar }))) writeSidebarCollapsed(prev === "rail");
  };
  const setLocale = async (next: "id" | "en") => {
    if (await save("appearance", { locale: next })) router.replace(`${pathname}${window.location.search}`, { locale: next });
  };
  const setNotify = (key: NotifyKey, on: boolean) => void save("notifications", { [key]: on });

  function logout() {
    clearAuthSession();
    fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    toast.success(t("loggedOut"));
    router.push("/");
  }

  const savedBadge = (g: Group) => (
    <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
      {status[g] === "saving" ? t("saving") : status[g] === "saved" ? t("saved") : ""}
    </p>
  );

  const linkRow = "flex items-center gap-3 px-4 py-3.5 text-[14px] font-medium text-foreground transition-colors hover:bg-foreground/[0.03] sm:px-5";

  return (
    <motion.div variants={staggerParent} initial="hidden" animate="show" className="max-w-2xl space-y-7">
      <InsetGroup title={t("appearance")} action={savedBadge("appearance")}>
        <InsetRow label={t("theme")} hint={t("themeHint")} stack>
          <Segmented
            label={t("theme")}
            value={draft.theme}
            onChange={setTheme}
            className="sm:w-72"
            options={[
              { value: "light", label: t("themeLight"), icon: <Sun className="h-3.5 w-3.5" /> },
              { value: "dark", label: t("themeDark"), icon: <Moon className="h-3.5 w-3.5" /> },
              { value: "system", label: t("themeSystem"), icon: <Monitor className="h-3.5 w-3.5" /> },
            ]}
          />
        </InsetRow>
        <InsetRow label={t("language")} hint={t("languageHint")} stack>
          <Segmented
            label={t("language")}
            value={draft.locale ?? locale}
            onChange={setLocale}
            className="sm:w-72"
            options={[
              { value: "id", label: tl("name.id") },
              { value: "en", label: tl("name.en") },
            ]}
          />
        </InsetRow>
        <InsetRow label={t("sidebar")} hint={t("sidebarHint")} stack>
          <Segmented
            label={t("sidebar")}
            value={draft.sidebar}
            onChange={setSidebar}
            className="sm:w-56"
            options={[
              { value: "panel", label: t("sidebarPanel") },
              { value: "rail", label: t("sidebarRail") },
            ]}
          />
        </InsetRow>
      </InsetGroup>

      {/* Notifikasi: matriks jenis (baris) × saluran (kolom) */}
      <InsetGroup
        title={t("notifications")}
        action={savedBadge("notifications")}
        footer={
          <>
            <p>{t("whatsappFooter")}</p>
            {user?.email && <p className="mt-1">{t("emailFooter", { email: user.email })}</p>}
          </>
        }
      >
        <div className="flex items-center gap-3 px-4 py-2.5 sm:px-5" aria-hidden>
          <span className="flex-1" />
          <span className="flex w-[52px] flex-col items-center gap-0.5 text-[11px] font-medium text-muted-foreground">
            <MessageCircle className="h-3.5 w-3.5" />
            {t("channelWa")}
          </span>
          <span className="flex w-[52px] flex-col items-center gap-0.5 text-[11px] font-medium text-muted-foreground">
            <Mail className="h-3.5 w-3.5" />
            {t("channelEmail")}
          </span>
        </div>
        {(
          [
            ["orders", "notify_wa_orders", "notify_email_orders"],
            ["reminders", "notify_wa_reminders", "notify_email_reminders"],
          ] as const
        ).map(([kind, wa, email]) => (
          <div key={kind} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-foreground">{t(kind)}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{t(`${kind}Hint`)}</p>
            </div>
            <span className="flex w-[52px] justify-center">
              <MacSwitch
                checked={draft[wa]}
                onChange={(on) => setNotify(wa, on)}
                label={t("switchLabel", { channel: t("channelWa"), kind: t(kind) })}
              />
            </span>
            <span className="flex w-[52px] justify-center">
              <MacSwitch
                checked={draft[email]}
                onChange={(on) => setNotify(email, on)}
                label={t("switchLabel", { channel: t("channelEmail"), kind: t(kind) })}
              />
            </span>
          </div>
        ))}
      </InsetGroup>

      <InsetGroup title={t("security")}>
        <InsetRow
          label={t("session")}
          hint={user?.email ? t("sessionHint", { email: user.email }) : t("sessionHintFallback")}
          stack
        >
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[10px] border border-destructive/30 px-4 text-[13px] font-semibold text-destructive transition-colors hover:bg-destructive/10 sm:w-auto"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t("logout")}
          </button>
        </InsetRow>
      </InsetGroup>

      <InsetGroup title={t("privacy")}>
        <Link href="/terms" className={linkRow}>
          <FileText className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="flex-1">{t("terms")}</span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Link>
        <Link href="/privacy" className={linkRow}>
          <ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden />
          <span className="flex-1">{t("privacyPolicy")}</span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Link>
      </InsetGroup>
    </motion.div>
  );
}
