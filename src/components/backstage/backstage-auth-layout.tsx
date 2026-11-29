"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { motion, AnimatePresence } from "motion/react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { WavyIcon } from "@/components/landing/wavy-icon";
import { WavyIconAnimated } from "@/components/landing/wavy-icon-animated";
import { LocaleToggle } from "@/components/i18n/locale-switcher";

export const authInputCls =
  "w-full rounded-lg bg-muted px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:ring-2 focus:ring-primary";
export const authLabelCls = "mb-1.5 block text-sm font-medium text-foreground";
export const authSubmitCls =
  "mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100";

/**
 * Halaman masuk/daftar Backstage (DESIGN §4 "Login admin": Column) — panel foto kiri (desktop) + form kanan,
 * sama dengan login pelanggan. Dipakai /creator/login, /creator/register, /admin/login.
 */
export function BackstageAuthLayout({
  title,
  subtitle,
  back = { href: "/", label: "" },
  wide = false,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  /** form lebar (pendaftaran) */
  wide?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Creator.auth");
  const [showBrand, setShowBrand] = useState(false);

  return (
    <div className="flex min-h-dvh w-full">
      <div
        className="relative hidden w-[45%] items-center justify-center overflow-hidden md:flex lg:w-[50%]"
        style={{ backgroundImage: "url(/images/login-otp.png)", backgroundSize: "cover", backgroundPosition: "center" }}
      >
        <motion.div layout className="relative z-10 flex items-center gap-3">
          <WavyIconAnimated size={48} color="var(--primary-foreground)" drawDuration={1.1} onFirstDrawComplete={() => setShowBrand(true)} />
          <AnimatePresence>
            {showBrand && (
              <motion.span
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="font-display text-4xl font-bold tracking-tight text-primary-foreground drop-shadow-lg"
              >
                {t("brand")}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <div className="flex w-full flex-col bg-background px-4 sm:px-12 md:w-[55%] md:px-14 lg:w-[50%] lg:px-20">
        <div className="flex items-center justify-between gap-3 pt-6">
          <Link href={back.href} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />
            {back.label || t("backHome")}
          </Link>
          <LocaleToggle />
        </div>
        <div className="flex flex-1 items-center py-8">
          <div className={`w-full ${wide ? "max-w-lg" : "max-w-sm"}`}>
            <div className="mb-6 flex items-center gap-2">
              <WavyIcon size={28} />
              <span className="font-display text-xl font-bold tracking-tight text-foreground">{t("brand")}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                {t("backstage")}
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            {subtitle && <div className="mt-2 text-sm text-muted-foreground">{subtitle}</div>}
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
