"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { BadgeCheck, Clock3, ShieldAlert, ShieldQuestion } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LegalStatus } from "@/lib/backstage-finance";

/* Gaya halaman Rekening & Informasi Legal (mengikuti referensi Loket): judul + garis tipis, input bergaris bawah, tombol biru. */

/** Judul halaman abu-abu gelap dengan garis pembatas tipis di bawahnya. */
export function FinanceTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="border-b border-border pb-3 font-display text-xl font-semibold text-foreground/80 sm:pb-4 sm:text-2xl">{children}</h1>
  );
}

/** Tombol utama biru, teks putih, sudut sedikit membulat. */
export const blueButton =
  "inline-flex items-center justify-center gap-2 rounded-md bg-info px-6 py-2.5 text-sm font-semibold text-info-foreground transition hover:bg-info/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";

/** Input model underline (bukan kotak). Tambahkan `border-destructive` saat error. */
export const lineInput =
  "w-full rounded-none border-0 border-b bg-transparent px-0 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-info disabled:cursor-not-allowed disabled:text-muted-foreground";

export const lineBorder = (error?: string) => (error ? "border-destructive" : "border-input");

/** Label di atas input + helper/error + counter. `id` wajib sama dengan id input di dalamnya. */
export function LineField({
  id,
  label,
  required,
  helper,
  error,
  counter,
  labelAside,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  helper?: string;
  error?: string;
  counter?: string;
  labelAside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium text-foreground/80">
          {label}
          {required && (
            <span className="ml-0.5 text-destructive" aria-hidden>
              *
            </span>
          )}
        </label>
        {labelAside}
      </div>
      {children}
      {(error || helper || counter) && (
        <div className="mt-1 flex items-start justify-between gap-3 text-xs leading-5">
          {error ? (
            <p id={`${id}-error`} className="text-destructive">
              {error}
            </p>
          ) : (
            <p id={`${id}-help`} className="text-muted-foreground">
              {helper}
            </p>
          )}
          {counter && <span className="shrink-0 text-muted-foreground">{counter}</span>}
        </div>
      )}
    </div>
  );
}

/** Status dokumen legal dari backend. */
export function LegalStatusBadge({ status, className }: { status: LegalStatus; className?: string }) {
  const t = useTranslations("Backstage.legal.status");
  const map = {
    unverified: { icon: ShieldQuestion, cls: "border-border bg-muted text-muted-foreground" },
    pending: { icon: Clock3, cls: "border-info/30 bg-info-subtle text-info" },
    verified: { icon: BadgeCheck, cls: "border-success/30 bg-success/10 text-success" },
    needs_revision: { icon: ShieldAlert, cls: "border-warning/30 bg-warning/10 text-warning" },
  }[status];
  const Icon = map.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold", map.cls, className)}>
      <Icon className="size-3.5" aria-hidden />
      {t(status)}
    </span>
  );
}
