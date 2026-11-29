"use client";

import { useTranslations } from "next-intl";
import { ArrowRight, LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import Navbar from "@/components/landing/navbar";

/** Placeholder /creator: judul singkat + tombol Daftar & Masuk (DESIGN §4 Axial: satu sumbu di tengah). */
export function CreatorPlaceholder() {
  const t = useTranslations("Creator.landing");
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Navbar />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-primary">{t("eyebrow")}</p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">{t("title")}</h1>
        <p className="mt-4 max-w-lg text-base text-muted-foreground">{t("subtitle")}</p>
        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/creator/register"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:brightness-110"
          >
            {t("register")}
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/creator/login"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-surface"
          >
            <LogIn className="h-4 w-4" />
            {t("login")}
          </Link>
        </div>
      </main>
    </div>
  );
}
